import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { moderate, REQUEST_KINDS } from "@/lib/moderation"

export const maxDuration = 60

// A böngésző egy mentés után kéri (lib/moderation-client.ts): Claude a háttérben megnézi a szöveget és a képet. Csak a
// saját tartalmat lehet kérni; a válasz azonnal jön, az ellenőrzés utána fut.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request)
  if (auth.response) return auth.response
  const { adminClient, user } = auth.context

  const body = await readJsonBody(request)
  const kind = typeof body?.kind === "string" && body.kind in REQUEST_KINDS ? body.kind : null
  const id = readUuid(body?.id)
  if (!kind || !id) return apiError("Érvénytelen kérés.", 400)

  let ownerId: string | null = null
  if (kind === "profile") ownerId = id
  else if (kind === "listing") ownerId = (await adminClient.from("ads").select("user_id").eq("id", id).maybeSingle()).data?.user_id ?? null
  else if (kind === "boat") ownerId = (await adminClient.from("boats").select("user_id").eq("id", id).maybeSingle()).data?.user_id ?? null
  else {
    const { data } = await adminClient.from("boat_events").select("boat:boats(user_id)").eq("id", id).maybeSingle()
    const boat = (Array.isArray(data?.boat) ? data?.boat[0] : data?.boat) as { user_id: string } | null | undefined
    ownerId = boat?.user_id ?? null
  }
  if (ownerId !== user.id) return apiError("Ehhez nincs jogosultságod.", 403)

  const deadline = Date.now() + 55_000
  after(async () => {
    for (const each of REQUEST_KINDS[kind]) await moderate(adminClient, each, id, { deadline })
  })
  return NextResponse.json({ ok: true }, { status: 202 })
}
