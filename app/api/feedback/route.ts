import { after, NextResponse, type NextRequest } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { apiError, readJsonBody } from "@/lib/api-request"
import { draftSupportReply } from "@/lib/support-agent"
import { isTestMode } from "@/lib/test-mode"

export const maxDuration = 60

// A teszten bejelentkezés nélkül is lehet visszajelzést küldeni, az élesen csak belépve. Összesen korlátozzuk, mennyi
// fér be egy napba.
const DAILY_FEEDBACK_LIMIT = 200

function readText(value: unknown, maxLength: number) {
  const text = typeof value === "string" ? value.trim() : ""
  return text ? text.slice(0, maxLength) : null
}

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) return apiError("Hiányzó Supabase konfiguráció.", 500)

  const body = await readJsonBody(request)
  const message = readText(body?.message, 1000)
  if (!message || message.length < 3) return apiError("A visszajelzés legalább 3 karakter legyen.", 400)

  const authorization = request.headers.get("authorization")
  const accessToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null
  let user: { id: string; email: string | null } | null = null
  if (accessToken) {
    const { data, error } = await createClient(supabaseUrl, supabaseAnonKey).auth.getUser(accessToken)
    if (error || !data.user) return apiError("Érvénytelen vagy lejárt bejelentkezés.", 401)
    user = { id: data.user.id, email: data.user.email ?? null }
  }

  if (!isTestMode && !user) return apiError("A visszajelzéshez be kell jelentkezned.", 401)

  const adminClient = createClient(supabaseUrl, serviceRoleKey)
  const { count, error: countError } = await adminClient
    .from("test_feedback")
    .select("id", { count: "exact", head: true })
    .gte("created_at", new Date(Date.now() - 86_400_000).toISOString())
  if (countError) {
    console.error("Visszajelzések számolási hiba:", countError)
    return apiError("A visszajelzést most nem sikerült elküldeni.", 500)
  }
  if ((count ?? 0) >= DAILY_FEEDBACK_LIMIT) return apiError("Ma már túl sok visszajelzés érkezett. Próbáld újra holnap.", 429)

  const { data: saved, error } = await adminClient.from("test_feedback").insert({
    message,
    page_path: readText(body?.pagePath, 300),
    user_id: user?.id ?? null,
    user_email: user?.email ?? null,
    user_agent: readText(request.headers.get("user-agent"), 500),
  }).select("id").single()
  if (error) {
    console.error("Visszajelzés mentési hiba:", error)
    return apiError("A visszajelzést most nem sikerült elküldeni.", 500)
  }

  // A válasz után az ügyfélszolgálati agent megírja a vázlatot (admin, Ügyfélszolgálat); ha most nem sikerül, a napi
  // futás pótolja.
  const deadline = Date.now() + 55_000
  after(() => draftSupportReply(adminClient, String(saved.id), { deadline }))

  return NextResponse.json({ ok: true })
}
