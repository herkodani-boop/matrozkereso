import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { sendAttendanceLetter } from "@/lib/attendance-letters"

// Az oldal a csapatból kilépés után hívja. Ha a kilépő egy 3 napon belüli eseményre ígérkezett, a kapitány azonnal
// levelet kap; a távolabbiakat az esti összefoglaló viszi.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const boatId = readUuid((await readJsonBody(request))?.boatId)
  if (!boatId) return apiError("Érvénytelen kérés.", 400)
  const { data: membership, error } = await adminClient.from("boat_team_members").select("id").eq("boat_id", boatId).eq("user_id", user.id).eq("status", "removed").limit(1).maybeSingle()
  if (error) {
    console.error("Kilépés utáni tagság lekérdezési hibája:", error)
    return apiError("A kapitány értesítése most nem sikerült.", 500)
  }
  if (!membership) return apiError("Nem léptél ki ebből a csapatból.", 403)
  return NextResponse.json({ ok: true, sent: await sendAttendanceLetter(adminClient, boatId) })
}
