import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, findOwnBoat, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { scheduleListingLetters } from "@/lib/listing-letters"
import { sendUrgentLetters, sendUrgentPushes } from "@/lib/team-letters"

// A jelentkezők levele fél perccel a mentés után megy ki.
export const maxDuration = 60

// Az oldal az esemény mentése és törlése után hívja. Hogy mi változott, azt az adatbázis naplója tudja, nem a
// hívó mondja meg. A csapatnak csak a 3 napon belüli eseményekről megy levél, a többit a napi összefoglaló viszi; az
// esemény hirdetésére jelentkezők mindig kapnak, ha más lett a nap vagy a helyszín.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const boatId = readUuid((await readJsonBody(request))?.boatId)
  if (!boatId) return apiError("Érvénytelen kérés.", 400)
  try {
    if (!(await findOwnBoat(adminClient, boatId, user.id))) return apiError("Csak a saját csapatodnak küldhetsz levelet.", 403)
    const applicants = await scheduleListingLetters(adminClient, boatId)
    // A telefonos appba a levéltől függetlenül, a válasz után.
    after(() => sendUrgentPushes(adminClient, boatId, user.id))
    return NextResponse.json({ ok: true, applicants, ...(await sendUrgentLetters(adminClient, boatId, user.id)) })
  } catch (error) {
    console.error("Sürgős levél küldési hiba:", error)
    return apiError("A csapat értesítése most nem sikerült.", 500)
  }
}
