import { NextResponse, type NextRequest } from "next/server"
import { apiError, findOwnBoat, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { sendUrgentLetters } from "@/lib/team-letters"

export const maxDuration = 30

// Az oldal az esemény mentése és törlése után hívja. Hogy mi változott, azt az adatbázis naplója tudja, nem a
// hívó mondja meg; levél csak a 3 napon belüli eseményekről megy, a többit a napi összefoglaló viszi.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const boatId = readUuid((await readJsonBody(request))?.boatId)
  if (!boatId) return apiError("Érvénytelen kérés.", 400)
  try {
    if (!(await findOwnBoat(adminClient, boatId, user.id))) return apiError("Csak a saját csapatodnak küldhetsz levelet.", 403)
    return NextResponse.json({ ok: true, ...(await sendUrgentLetters(adminClient, boatId, user.id)) })
  } catch (error) {
    console.error("Sürgős levél küldési hiba:", error)
    return apiError("A csapat értesítése most nem sikerült.", 500)
  }
}
