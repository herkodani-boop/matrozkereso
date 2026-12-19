import { NextResponse, type NextRequest } from "next/server"
import { apiError, createAdminClient, readJsonBody, requireUser } from "@/lib/api-request"

// A telefonos app push-azonosítója (lib/push-client.ts). POST: a belépett felhasználó telefonja (ha a telefonon
// korábban más volt belépve, a sor átkerül). DELETE: kijelentkezés után; ilyenkor már nincs belépés, ezért csak az
// azonosító kell hozzá, amit csak maga a telefon ismer.

function readToken(value: unknown) {
  const token = typeof value === "string" ? value.trim() : ""
  return token.length >= 20 && token.length <= 4096 && !/\s/.test(token) ? token : null
}

export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "Ehhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context
  const body = await readJsonBody(request)
  const token = readToken(body?.token)
  const platform = body?.platform === "android" || body?.platform === "ios" ? body.platform : null
  const variant = body?.variant === "teszt" ? "teszt" : body?.variant === "eles" ? "eles" : null
  if (!token || !platform || !variant) return apiError("Érvénytelen kérés.", 400)

  const { error } = await adminClient
    .from("push_devices")
    .upsert({ user_id: user.id, token, platform, variant, last_seen_at: new Date().toISOString() }, { onConflict: "token" })
  if (error) {
    console.error("Push-azonosító mentési hiba:", error)
    return apiError("Az értesítések bekapcsolása most nem sikerült.", 500)
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: NextRequest) {
  const token = readToken((await readJsonBody(request))?.token)
  if (!token) return apiError("Érvénytelen kérés.", 400)
  const adminClient = createAdminClient()
  if (!adminClient) return apiError("Hiányzó Supabase konfiguráció.", 500)
  const { error } = await adminClient.from("push_devices").delete().eq("token", token)
  if (error) {
    console.error("Push-azonosító törlési hiba:", error)
    return apiError("Nem sikerült.", 500)
  }
  return NextResponse.json({ ok: true })
}
