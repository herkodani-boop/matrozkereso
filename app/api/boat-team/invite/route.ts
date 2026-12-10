import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { inviteToTeam } from "@/lib/team-invitation"

// A hajókép letöltése, átalakítása és a levélküldés egy kérésben történik; ehhez az alapértelmezettnél több idő kell.
export const maxDuration = 30

function readEmail(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : ""
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : null
}

export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A meghívás elküldéséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient, supabaseUrl } = auth.context

  const body = await readJsonBody(request)
  const email = readEmail(body?.email)
  const boatId = readUuid(body?.boatId)
  const invitedName = typeof body?.invitedName === "string" ? body.invitedName.trim().slice(0, 100) || null : null
  if (!email || !boatId) return apiError("Adj meg egy érvényes e-mail-címet.", 400)

  const { data: boat, error: boatError } = await adminClient
    .from("boats")
    .select("id, name, image_url")
    .eq("id", boatId)
    .eq("user_id", user.id)
    .maybeSingle()
  if (boatError) {
    console.error("Hajó lekérdezési hiba meghíváskor:", boatError)
    return apiError("A hajó adatait nem sikerült betölteni.", 500)
  }
  if (!boat) return apiError("Csak a saját hajód csapatába hívhatsz meg valakit.", 403)

  const result = await inviteToTeam({ adminClient, supabaseUrl, captain: user, boat, email, invitedName })
  if (!result.ok) return apiError(result.error, result.status)
  return NextResponse.json({ ok: true, sent: true })
}
