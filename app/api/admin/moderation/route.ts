import { NextResponse, type NextRequest } from "next/server"
import { requireAdminAccess } from "@/lib/admin-platform"
import { readJsonBody } from "@/lib/api-request"
import { KIND_LABELS, removeFlaggedImage, type ModerationKind } from "@/lib/moderation"
import type { ModerationFlagView } from "@/lib/moderation-types"

const DAY_MS = 86_400_000

type FlagRow = { id: number; kind: ModerationKind; record_id: string; owner_id: string | null; categories: string[]; reason: string | null; excerpt: string | null; action: ModerationFlagView["action"]; status: ModerationFlagView["status"]; created_at: string; decided_at: string | null }

// Az admin oldal Moderálás része: a döntésre váró jelzések, és az elmúlt 30 nap döntései.
export async function GET() {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient } = access

  const since = new Date(Date.now() - 30 * DAY_MS).toISOString()
  const { data, error: flagsError } = await adminClient
    .from("moderation_checks")
    .select("id, kind, record_id, owner_id, categories, reason, excerpt, action, status, created_at, decided_at")
    .eq("verdict", "flagged")
    .or(`status.eq.open,created_at.gte.${since}`)
    .order("created_at", { ascending: false })
    .limit(200)
  if (flagsError) {
    console.error("Moderálási jelzések lekérdezési hiba:", flagsError)
    return NextResponse.json({ error: "A jelzéseket most nem sikerült betölteni." }, { status: 500 })
  }
  const flags = (data ?? []) as FlagRow[]
  const idsOf = (...kinds: ModerationKind[]) => [...new Set(flags.filter((flag) => kinds.includes(flag.kind)).map((flag) => flag.record_id))]
  const ownerIds = [...new Set(flags.flatMap((flag) => (flag.owner_id ? [flag.owner_id] : [])))]
  const [ads, boats, events, owners] = await Promise.all([
    idsOf("listing").length ? adminClient.from("ads").select("id, title").in("id", idsOf("listing")) : { data: [] },
    idsOf("boat", "boat_image").length ? adminClient.from("boats").select("id, name").in("id", idsOf("boat", "boat_image")) : { data: [] },
    idsOf("event").length ? adminClient.from("boat_events").select("id, title").in("id", idsOf("event")) : { data: [] },
    ownerIds.length ? adminClient.from("users").select("id, full_name, email").in("id", ownerIds) : { data: [] },
  ])
  const titles = new Map<string, string>([
    ...((ads.data ?? []) as { id: string; title: string }[]).map((row) => [`listing:${row.id}`, row.title] as [string, string]),
    ...((boats.data ?? []) as { id: string; name: string }[]).flatMap((row) => [[`boat:${row.id}`, row.name], [`boat_image:${row.id}`, row.name]] as [string, string][]),
    ...((events.data ?? []) as { id: string; title: string }[]).map((row) => [`event:${row.id}`, row.title] as [string, string]),
  ])
  const people = new Map(((owners.data ?? []) as { id: string; full_name: string | null; email: string | null }[]).map((row) => [row.id, row]))

  const views: ModerationFlagView[] = flags.map((flag) => {
    const owner = flag.owner_id ? people.get(flag.owner_id) : undefined
    return {
      id: Number(flag.id),
      kind: flag.kind,
      kindLabel: KIND_LABELS[flag.kind] ?? flag.kind,
      title: titles.get(`${flag.kind}:${flag.record_id}`) ?? (flag.kind === "profile" || flag.kind === "avatar" ? owner?.full_name ?? null : null),
      owner: owner ? { name: owner.full_name, email: owner.email } : null,
      categories: flag.categories ?? [],
      reason: flag.reason,
      excerpt: flag.excerpt,
      action: flag.action,
      status: flag.status,
      createdAt: flag.created_at,
      decidedAt: flag.decided_at,
      link: flag.kind === "listing" ? `/hirdetes/${flag.record_id}` : null,
    }
  })
  return NextResponse.json({ flags: views, aiReady: Boolean(process.env.ANTHROPIC_API_KEY) }, { headers: { "Cache-Control": "no-store" } })
}

// Döntés egy jelzésről: approve (rendben; az elrejtett hirdetés újra megjelenik) vagy remove (eltávolítva; a hirdetés
// rejtve marad, a többit a Platformkezelésben lehet javítani vagy törölni).
export async function POST(request: NextRequest) {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient, userId } = access

  const body = await readJsonBody(request)
  const id = Number(body?.id)
  const action = body?.action
  if (!Number.isInteger(id) || (action !== "approve" && action !== "remove")) return NextResponse.json({ error: "Érvénytelen kérés." }, { status: 400 })

  const { data: flag, error: flagError } = await adminClient.from("moderation_checks").select("id, kind, record_id, action, status, excerpt").eq("id", id).eq("verdict", "flagged").maybeSingle()
  if (flagError) {
    console.error("Moderálási jelzés lekérdezési hiba:", flagError)
    return NextResponse.json({ error: "A jelzést most nem sikerült betölteni." }, { status: 500 })
  }
  if (!flag) return NextResponse.json({ error: "Nincs ilyen jelzés." }, { status: 404 })
  if (flag.status !== "open") return NextResponse.json({ error: "Erről már döntöttél." }, { status: 409 })

  if (action === "approve" && flag.kind === "listing" && flag.action === "held") {
    const { error: releaseError } = await adminClient.from("ads").update({ is_active: true }).eq("id", flag.record_id).eq("is_deleted", false).is("cancelled_at", null)
    if (releaseError) {
      console.error("Hirdetés visszaállítási hiba:", releaseError)
      return NextResponse.json({ error: "A hirdetést most nem sikerült visszaállítani." }, { status: 500 })
    }
  }
  // A meghagyott (nem durva) képet az „Kép törlése” tényleg törli, és a tulajdonos levelet kap róla.
  let decidedAction: ModerationFlagView["action"] = flag.action
  if (action === "remove" && (flag.kind === "boat_image" || flag.kind === "avatar") && flag.action === "none" && flag.excerpt) {
    try {
      if (await removeFlaggedImage(adminClient, flag.kind, flag.record_id, flag.excerpt)) decidedAction = "image_removed"
    } catch (removeError) {
      console.error("Jelzett kép törlési hiba:", removeError)
      return NextResponse.json({ error: "A képet most nem sikerült törölni." }, { status: 500 })
    }
  }
  const { error: saveError } = await adminClient
    .from("moderation_checks")
    .update({ status: action === "approve" ? "approved" : "removed", action: decidedAction, decided_at: new Date().toISOString(), decided_by: userId })
    .eq("id", id)
  if (saveError) {
    console.error("Moderálási döntés mentési hiba:", saveError)
    return NextResponse.json({ error: "A döntést most nem sikerült menteni." }, { status: 500 })
  }
  return NextResponse.json({ ok: true, action: decidedAction })
}
