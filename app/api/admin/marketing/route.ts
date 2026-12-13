import { after, NextResponse, type NextRequest } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { requireAdminAccess } from "@/lib/admin-platform"
import { readJsonBody } from "@/lib/api-request"
import { getAppBaseUrl } from "@/lib/email-html"
import { facebookConfig, facebookPostUrl, publishToFacebook } from "@/lib/facebook-page"
import { loadListing } from "@/lib/listing-data"
import { shareImagePath } from "@/lib/listing-share"
import { generateMarketingDrafts, regenerateMarketingDraft, SITE_IMAGES } from "@/lib/marketing-agent"
import type { MarketingAction, MarketingDraftView } from "@/lib/marketing-types"

export const maxDuration = 60

const DAY_MS = 86_400_000
const MAX_BODY = 5000
const ACTIONS: MarketingAction[] = ["save", "regenerate", "discard", "mark_posted", "publish", "generate"]
// Ha egy kitétel félbeszakadt (például a függvény leállt), ennyi idő után újra lehet próbálni.
const PUBLISH_LOCK_MS = 2 * 60_000

type DraftRow = { id: number; kind: "post" | "reel"; body: string; suggested_at: string | null; image_hint: string | null; image_url: string | null; link: string | null; check_note: string | null; status: MarketingDraftView["status"]; fb_post_id: string | null; created_at: string; decided_at: string | null }
const COLUMNS = "id, kind, body, suggested_at, image_hint, image_url, link, check_note, status, fb_post_id, created_at, decided_at"

// A kép kulcsából (hero, logo, listing:<azonosító>) a teljes cím; ha a hirdetés már nem nyilvános, null.
async function resolveImage(adminClient: SupabaseClient, image: string | null) {
  if (!image) return null
  const base = getAppBaseUrl()
  if (image === "hero" || image === "logo") return `${base}${SITE_IMAGES[image]}`
  if (!image.startsWith("listing:")) return null
  const listing = await loadListing(adminClient, image.slice(8)).catch(() => null)
  return listing && (listing.state === "open" || listing.state === "full") ? `${base}${shareImagePath(listing)}` : null
}

async function toView(adminClient: SupabaseClient, row: DraftRow): Promise<MarketingDraftView> {
  return {
    id: Number(row.id),
    kind: row.kind,
    body: row.body,
    suggestedAt: row.suggested_at,
    imageHint: row.image_hint,
    image: row.image_url,
    imageUrl: row.status === "vazlat" ? await resolveImage(adminClient, row.image_url) : null,
    link: row.link,
    checkNote: row.check_note,
    status: row.status,
    fbPostUrl: row.fb_post_id ? facebookPostUrl(row.fb_post_id) : null,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
  }
}

// Az elmúlt 60 nap vázlatai; aiReady: van-e Claude-kulcs; facebook: kitehető-e innen a poszt, és ha nem, miért.
export async function GET() {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient } = access
  const { data, error: loadError } = await adminClient
    .from("marketing_drafts")
    .select(COLUMNS)
    .gte("created_at", new Date(Date.now() - 60 * DAY_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(100)
  if (loadError) {
    console.error("Marketing-vázlatok lekérdezési hiba:", loadError)
    return NextResponse.json({ error: "A vázlatokat most nem sikerült betölteni." }, { status: 500 })
  }
  const drafts = await Promise.all(((data ?? []) as DraftRow[]).map((row) => toView(adminClient, row)))
  const facebook = facebookConfig()
  return NextResponse.json(
    { drafts, aiReady: Boolean(process.env.ANTHROPIC_API_KEY), facebook: facebook.ready ? { ready: true } : { ready: false, reason: facebook.reason } },
    { headers: { "Cache-Control": "no-store" } },
  )
}

function readBody(value: unknown) {
  const body = typeof value === "string" ? value.trim() : ""
  return body.length >= 3 && body.length <= MAX_BODY ? body : null
}

export async function POST(request: NextRequest) {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient, userId } = access

  const input = await readJsonBody(request)
  const action = input?.action as MarketingAction
  if (!ACTIONS.includes(action)) return NextResponse.json({ error: "Érvénytelen kérés." }, { status: 400 })

  if (action === "generate") {
    if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "Nincs beállítva az ANTHROPIC_API_KEY, ezért Claude most nem tud vázlatot írni." }, { status: 409 })
    const deadline = Date.now() + 55_000
    after(() => generateMarketingDrafts(adminClient, { deadline }).catch((generateError: unknown) => console.error("Marketing-vázlatok hiba:", generateError)))
    return NextResponse.json({ ok: true }, { status: 202 })
  }

  const id = Number(input?.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Érvénytelen kérés." }, { status: 400 })
  const { data: draft, error: draftError } = await adminClient.from("marketing_drafts").select(COLUMNS).eq("id", id).maybeSingle()
  if (draftError) {
    console.error("Marketing-vázlat lekérdezési hiba:", draftError)
    return NextResponse.json({ error: "A vázlatot most nem sikerült betölteni." }, { status: 500 })
  }
  if (!draft) return NextResponse.json({ error: "Nincs ilyen vázlat." }, { status: 404 })
  if (draft.status !== "vazlat") return NextResponse.json({ error: "Ez a vázlat már nem szerkeszthető." }, { status: 409 })

  const now = new Date().toISOString()
  const decided = { decided_at: now, decided_by: userId, updated_at: now }

  if (action === "regenerate") {
    if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "Nincs beállítva az ANTHROPIC_API_KEY, ezért Claude most nem tud vázlatot írni." }, { status: 409 })
    const deadline = Date.now() + 55_000
    after(() => regenerateMarketingDraft(adminClient, id, { deadline }).catch((regenerateError: unknown) => console.error("Marketing-vázlat újraírási hiba:", regenerateError)))
    return NextResponse.json({ ok: true }, { status: 202 })
  }

  if (action === "discard") {
    const { error: saveError } = await adminClient.from("marketing_drafts").update({ status: "elvetve", ...decided }).eq("id", id).eq("status", "vazlat")
    if (saveError) {
      console.error("Marketing-vázlat elvetési hiba:", saveError)
      return NextResponse.json({ error: "Most nem sikerült elvetni." }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }

  // A többi művelet a képernyőn látott (akár átírt) szöveggel dolgozik, és azt menti el.
  const body = readBody(input?.body)
  if (!body) return NextResponse.json({ error: `A szöveg 3–${MAX_BODY} karakter legyen.` }, { status: 400 })
  const image = input?.image === null || input?.image === "" ? null : typeof input?.image === "string" ? input.image : draft.image_url
  if (image !== null && image !== draft.image_url) return NextResponse.json({ error: "Csak a javasolt képet lehet megtartani vagy elhagyni." }, { status: 400 })

  if (action === "save") {
    const { error: saveError } = await adminClient.from("marketing_drafts").update({ body, image_url: image, updated_at: now }).eq("id", id).eq("status", "vazlat")
    if (saveError) {
      console.error("Marketing-vázlat mentési hiba:", saveError)
      return NextResponse.json({ error: "Most nem sikerült menteni." }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }

  if (action === "mark_posted") {
    const { error: saveError } = await adminClient.from("marketing_drafts").update({ body, image_url: image, status: "kiteve", ...decided }).eq("id", id).eq("status", "vazlat")
    if (saveError) {
      console.error("Marketing-vázlat jelölési hiba:", saveError)
      return NextResponse.json({ error: "Most nem sikerült megjelölni." }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }

  // publish: a Reel kézzel készül, azt nem lehet innen kitenni.
  if (draft.kind !== "post") return NextResponse.json({ error: "A Reel-ötletet kézzel kell elkészíteni és kitenni." }, { status: 409 })
  const facebook = facebookConfig()
  if (!facebook.ready) return NextResponse.json({ error: facebook.reason }, { status: 409 })
  // Foglalás: ha közben egy másik kattintás már kiteszi, ez nem posztol még egyszer.
  const { data: claimed, error: claimError } = await adminClient
    .from("marketing_drafts")
    .update({ publish_started_at: now })
    .eq("id", id)
    .eq("status", "vazlat")
    .or(`publish_started_at.is.null,publish_started_at.lt.${new Date(Date.now() - PUBLISH_LOCK_MS).toISOString()}`)
    .select("id")
  if (claimError) {
    console.error("Marketing-vázlat foglalási hiba:", claimError)
    return NextResponse.json({ error: "Most nem sikerült kitenni." }, { status: 500 })
  }
  if (!claimed || claimed.length === 0) return NextResponse.json({ error: "Ezt a posztot épp most teszi ki valaki. Frissítsd az oldalt pár perc múlva." }, { status: 409 })

  try {
    const imageUrl = await resolveImage(adminClient, image)
    const postId = await publishToFacebook({ message: body, link: draft.link, imageUrl })
    const { error: saveError } = await adminClient.from("marketing_drafts").update({ body, image_url: image, status: "kiteve", fb_post_id: postId, ...decided }).eq("id", id)
    if (saveError) console.error("Marketing-vázlat mentési hiba (a poszt kint van):", saveError)
    return NextResponse.json({ ok: true, url: facebookPostUrl(postId) })
  } catch (publishError) {
    await adminClient.from("marketing_drafts").update({ publish_started_at: null }).eq("id", id)
    console.error("Facebook-kitétel hiba:", publishError)
    return NextResponse.json({ error: publishError instanceof Error ? publishError.message : "A Facebook most nem fogadta el a posztot." }, { status: 502 })
  }
}
