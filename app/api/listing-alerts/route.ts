import { NextResponse, type NextRequest } from "next/server"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { apiError, readJsonBody, requireUser } from "@/lib/api-request"
import { MAX_ALERTS, normalizeAlertCondition, readLevel, sameAlert, type AlertCondition } from "@/lib/listing-alert-condition"
import { readSettingsToken } from "@/lib/mail-links"

// „Szólunk, ha lesz szabad hely”: a feliratkozások listája, felvétele és törlése. Belépve a fiókból, a levél
// „Értesítések beállítása” linkjéről az aláírt tokennel (felvenni csak belépve lehet).
// action: "list" | "create" | "delete" (id) | "delete-all"

type Caller = { userId: string; adminClient: SupabaseClient; viaToken: boolean }

async function identify(request: NextRequest, token: unknown): Promise<Caller | { response: NextResponse }> {
  if (typeof token !== "string") {
    const auth = await requireUser(request, "Az értesítésekhez be kell jelentkezned.")
    return auth.response ? { response: auth.response } : { userId: auth.context.user.id, adminClient: auth.context.adminClient, viaToken: false }
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return { response: apiError("Hiányzó Supabase konfiguráció.", 500) }
  const userId = readSettingsToken(token)
  if (!userId) return { response: apiError("Ez a link hiányos vagy hibás. Nyisd meg újra a levélből.", 404) }
  return { userId, adminClient: createClient(supabaseUrl, serviceRoleKey), viaToken: true }
}

type AlertOut = AlertCondition & { id: string; createdAt: string }

async function listAlerts(adminClient: SupabaseClient, userId: string) {
  const [alerts, profile] = await Promise.all([
    adminClient.from("listing_alerts").select("id, posts, commitment, created_at").eq("user_id", userId).order("created_at", { ascending: true }),
    adminClient.from("users").select("level").eq("id", userId).maybeSingle(),
  ])
  if (alerts.error) throw alerts.error
  const list: AlertOut[] = (alerts.data ?? []).map((row) => ({ id: String(row.id), createdAt: String(row.created_at), ...normalizeAlertCondition(row) }))
  return { alerts: list, level: readLevel(profile.data?.level) }
}

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request)
  const caller = await identify(request, body?.token)
  if ("response" in caller) return caller.response
  const { userId, adminClient, viaToken } = caller
  const action = body?.action

  try {
    if (action === "create") {
      if (viaToken) return apiError("Feliratkozni belépve lehet.", 403)
      const condition = normalizeAlertCondition({ posts: body?.posts, commitment: body?.commitment })
      const current = await listAlerts(adminClient, userId)
      const existing = current.alerts.find((alert) => sameAlert(alert, condition))
      if (existing) return NextResponse.json({ ok: true, alert: existing, ...current })
      if (current.alerts.length >= MAX_ALERTS) {
        return apiError(`Legfeljebb ${MAX_ALERTS} értesítést kérhetsz. Törölj egyet a Profilom › Értesítések alatt.`, 409)
      }
      const { data, error } = await adminClient.from("listing_alerts").insert({ user_id: userId, posts: condition.posts, commitment: condition.commitment }).select("id, created_at").single()
      // Ha közben ugyanez létrejött (két koppintás), az is jó.
      if (error && error.code !== "23505") throw error
      const next = await listAlerts(adminClient, userId)
      return NextResponse.json({ ok: true, alert: next.alerts.find((alert) => sameAlert(alert, condition)) ?? (data ? { id: String(data.id), createdAt: String(data.created_at), ...condition } : null), ...next })
    }
    if (action === "delete" && typeof body?.id === "string") {
      const { error } = await adminClient.from("listing_alerts").delete().eq("id", body.id).eq("user_id", userId)
      if (error) throw error
    } else if (action === "delete-all") {
      const { error } = await adminClient.from("listing_alerts").delete().eq("user_id", userId)
      if (error) throw error
    } else if (action !== "list") {
      return apiError("Ismeretlen kérés.", 400)
    }
    return NextResponse.json({ ok: true, ...(await listAlerts(adminClient, userId)) })
  } catch (error) {
    console.error("Szabad hely értesítés hiba:", error)
    return apiError("Az értesítést most nem sikerült menteni. Próbáld újra.", 500)
  }
}
