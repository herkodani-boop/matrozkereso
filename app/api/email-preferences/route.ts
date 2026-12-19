import { NextResponse, type NextRequest } from "next/server"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { apiError, readJsonBody, requireUser } from "@/lib/api-request"
import { readSettingsToken } from "@/lib/mail-links"
import { DEFAULT_PREFERENCES } from "@/lib/team-digest"
import { loadPreferences } from "@/lib/team-mail-data"

async function readPreferences(adminClient: SupabaseClient, userId: string) {
  return (await loadPreferences(adminClient, [userId])).get(userId) ?? DEFAULT_PREFERENCES
}

// A telefonos értesítés (push) kapcsolója és a belépett telefonok száma. Csak a profil oldalon kell, a levél linkjén nem.
async function readPush(adminClient: SupabaseClient, userId: string) {
  const [preference, devices] = await Promise.all([
    adminClient.from("email_preferences").select("push").eq("user_id", userId).maybeSingle(),
    adminClient.from("push_devices").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ])
  if (preference.error) throw preference.error
  if (devices.error) throw devices.error
  return { push: preference.data?.push !== false, pushDevices: devices.count ?? 0 }
}

// Ki kéri: a profil oldalról a bejelentkezett felhasználó, a levélből az aláírt token tulajdonosa.
async function identify(request: NextRequest, token: unknown) {
  if (typeof token !== "string") {
    const auth = await requireUser(request, "A levelek beállításához be kell jelentkezned.")
    return auth.response ? { response: auth.response } : { userId: auth.context.user.id, adminClient: auth.context.adminClient }
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return { response: apiError("Hiányzó Supabase konfiguráció.", 500) }
  const userId = readSettingsToken(token)
  if (!userId) return { response: apiError("Ez a link hiányos vagy hibás. Nyisd meg újra a levélből.", 404) }
  return { userId, adminClient: createClient(supabaseUrl, serviceRoleKey) }
}

// daily, urgent (és belépve push): amelyiket megadják, azt menti; egyik nélkül csak visszaadja a mostani állapotot.
export async function POST(request: NextRequest) {
  const body = await readJsonBody(request)
  const caller = await identify(request, body?.token)
  if (caller.response) return caller.response
  const { userId, adminClient } = caller
  try {
    const current = await readPreferences(adminClient, userId)
    const next = {
      daily: typeof body?.daily === "boolean" ? body.daily : current.daily,
      urgent: typeof body?.urgent === "boolean" ? body.urgent : current.urgent,
    }
    if (next.daily !== current.daily || next.urgent !== current.urgent) {
      const { error } = await adminClient
        .from("email_preferences")
        .upsert({ user_id: userId, daily_digest: next.daily, urgent: next.urgent, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      if (error) throw error
    }
    if (typeof body?.token === "string") return NextResponse.json({ ok: true, ...next })
    const pushState = await readPush(adminClient, userId)
    if (typeof body?.push === "boolean" && body.push !== pushState.push) {
      const { error } = await adminClient
        .from("email_preferences")
        .upsert({ user_id: userId, daily_digest: next.daily, urgent: next.urgent, push: body.push, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      if (error) throw error
      pushState.push = body.push
    }
    return NextResponse.json({ ok: true, ...next, ...pushState })
  } catch (error) {
    console.error("Levélbeállítások mentési hiba:", error)
    return apiError("A beállításodat nem sikerült elmenteni. Próbáld újra.", 500)
  }
}
