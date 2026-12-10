import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { apiError } from "@/lib/api-request"
import { getAppBaseUrl } from "@/lib/email-html"
import { readSettingsToken } from "@/lib/mail-links"

function readParams(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? ""
  return { token, userId: readSettingsToken(token), urgent: request.nextUrl.searchParams.get("kind") === "urgent" }
}

// A levelezők beépített "Leiratkozás" gombja hívja (RFC 8058): egyetlen POST, oldal és belépés nélkül.
export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return apiError("Hiányzó Supabase konfiguráció.", 500)
  const { userId, urgent } = readParams(request)
  if (!userId) return apiError("Érvénytelen leiratkozási link.", 404)

  const { error } = await createClient(supabaseUrl, serviceRoleKey)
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
  const { token, userId, urgent } = readParams(request)
  return NextResponse.redirect(userId ? `${getAppBaseUrl()}/levelek/${token}?ki=${urgent ? "surgos" : "napi"}` : getAppBaseUrl())
}
