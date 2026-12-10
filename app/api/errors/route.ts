import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { apiError, readJsonBody } from "@/lib/api-request"
import { toErrorRow } from "@/lib/error-log"

// Bejelentkezés nélkül is hívható, ezért óránként összesen ennyi böngészőhibát fogadunk.
const HOURLY_LIMIT = 100

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return apiError("Hiányzó Supabase konfiguráció.", 500)
  const fetchSite = request.headers.get("sec-fetch-site")
  if (fetchSite && fetchSite !== "same-origin") return apiError("Érvénytelen kérés.", 403)

  const body = await readJsonBody(request)
  const text = (value: unknown) => (typeof value === "string" ? value : "")
  if (!text(body?.message).trim()) return apiError("Érvénytelen kérés.", 400)

  const adminClient = createClient(supabaseUrl, serviceRoleKey)
  const { count, error: countError } = await adminClient
    .from("app_errors")
    .select("id", { count: "exact", head: true })
    .eq("source", "browser")
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString())
  // A naplózás hibáját itt nem jelezzük tovább: abból csak újabb hibajelentés lenne.
  if (countError || (count ?? 0) >= HOURLY_LIMIT) return NextResponse.json({ ok: true })

  await adminClient.from("app_errors").insert(toErrorRow({ source: "browser", message: text(body?.message), detail: text(body?.detail), pagePath: text(body?.path) }))
  return NextResponse.json({ ok: true })
}
