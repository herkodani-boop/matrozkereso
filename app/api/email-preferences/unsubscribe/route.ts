import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { apiError } from "@/lib/api-request"
import { getAppBaseUrl } from "@/lib/email-html"
import { readSettingsToken } from "@/lib/mail-links"

function readParams(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? ""
  const kind = request.nextUrl.searchParams.get("kind")
  return { token, userId: readSettingsToken(token), urgent: kind === "urgent", alerts: kind === "alerts" }
}

// A levelezők beépített "Leiratkozás" gombja hívja (RFC 8058): egyetlen POST, oldal és belépés nélkül.
export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return apiError("Hiányzó Supabase konfiguráció.", 500)
  const { userId, urgent, alerts } = readParams(request)
  if (!userId) return apiError("Érvénytelen leiratkozási link.", 404)

  // A szabad hely értesítésnél minden feliratkozása megszűnik.
  const { error } = alerts
    ? await createClient(supabaseUrl, serviceRoleKey).from("listing_alerts").delete().eq("user_id", userId)
    : await createClient(supabaseUrl, serviceRoleKey)
    .from("email_preferences")
    .upsert({ user_id: userId, ...(urgent ? { urgent: false } : { daily_digest: false }), updated_at: new Date().toISOString() }, { onConflict: "user_id" })
  if (error) {
    console.error("Leiratkozási hiba:", error)
    return apiError("A leiratkozás most nem sikerült.", 500)
  }
  return NextResponse.json({ ok: true })
}

// Ha valaki böngészőben nyitja meg, a beállítások oldalára visszük.
export async function GET(request: NextRequest) {
  const { token, userId, urgent, alerts } = readParams(request)
  return NextResponse.redirect(userId ? `${getAppBaseUrl()}/levelek/${token}?ki=${alerts ? "szabad-hely" : urgent ? "surgos" : "napi"}` : getAppBaseUrl())
}
