import { NextResponse, type NextRequest } from "next/server"
import { apiError, findOwnBoat, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { disableLinks, loadLinkState, replaceLink } from "@/lib/invite-link"

const SIGN_IN = "A meghívó linkhez be kell jelentkezned."
const FORBIDDEN = "Csak a saját hajód meghívó linkjét kezelheted."
const FAILED = "A meghívó linket most nem sikerült betölteni. Próbáld újra."

// A csapat meghívó linkje, ahogy a kapitány látja.
export async function GET(request: NextRequest) {
  const auth = await requireUser(request, SIGN_IN)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const boatId = readUuid(request.nextUrl.searchParams.get("boatId"))
  if (!boatId) return apiError("Érvénytelen kérés.", 400)
  try {
    if (!(await findOwnBoat(adminClient, boatId, user.id))) return apiError(FORBIDDEN, 403)
    return NextResponse.json(await loadLinkState(adminClient, boatId))
  } catch (error) {
    console.error("Meghívó link lekérdezési hiba:", error)
    return apiError(FAILED, 500)
  }
}

// action: "create" új linket készít (a régi megszűnik), "disable" kikapcsolja.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, SIGN_IN)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const boatId = readUuid(body?.boatId)
  const action = body?.action
  if (!boatId || (action !== "create" && action !== "disable")) return apiError("Érvénytelen kérés.", 400)
  try {
    if (!(await findOwnBoat(adminClient, boatId, user.id))) return apiError(FORBIDDEN, 403)
    if (action === "create") return NextResponse.json(await replaceLink(adminClient, boatId))
    await disableLinks(adminClient, boatId)
    return NextResponse.json(await loadLinkState(adminClient, boatId))
  } catch (error) {
    console.error("Meghívó link módosítási hiba:", error)
    return apiError(FAILED, 500)
  }
}
