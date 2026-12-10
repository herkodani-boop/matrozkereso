import { NextResponse, type NextRequest } from "next/server"
import { apiError, firstRow, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { inviteToTeam } from "@/lib/team-invitation"

export const maxDuration = 30

type BoatRow = { id: string; name: string | null; image_url: string | null; user_id: string }
type AdRow = { user_id: string; boat: BoatRow | BoatRow[] | null }

// Elfogadott jelentkező meghívása a csapatba. Az elfogadás csak arra az alkalomra szól, ezért a
// csapattagsághoz neki is el kell fogadnia a meghívót.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A meghívás elküldéséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user: captain, adminClient, supabaseUrl } = auth.context

  const body = await readJsonBody(request)
  const applicationId = readUuid(body?.applicationId)
  if (!applicationId) return apiError("Érvénytelen kérés.", 400)

  const { data: application, error: applicationError } = await adminClient
    .from("applications")
    .select("id, user_id, status, ad:ads(user_id, boat:boats(id, name, image_url, user_id))")
    .eq("id", applicationId)
    .maybeSingle()
  if (applicationError) {
    console.error("Jelentkezés lekérdezési hiba csapatmeghíváskor:", applicationError)
    return apiError("A jelentkezést nem sikerült betölteni.", 500)
  }
  if (!application) return apiError("A jelentkezés nem található.", 404)

  const ad = firstRow(application.ad as AdRow | AdRow[] | null)
  const boat = firstRow(ad?.boat)
  if (!ad || ad.user_id !== captain.id || !boat || boat.user_id !== captain.id) {
    return apiError("Nincs jogosultságod ehhez a jelentkezéshez.", 403)
  }
  if (application.status !== "accepted") return apiError("Csak elfogadott jelentkezőt hívhatsz meg a csapatba.", 409)

  const applicantId = String(application.user_id)
  const [membershipResult, profileResult, accountResult] = await Promise.all([
    adminClient.from("boat_team_members").select("id").eq("boat_id", boat.id).eq("user_id", applicantId).eq("status", "active").maybeSingle(),
    adminClient.from("users").select("full_name").eq("id", applicantId).maybeSingle(),
    adminClient.auth.admin.getUserById(applicantId),
  ])
  if (membershipResult.error) {
    console.error("Csapattagság lekérdezési hiba csapatmeghíváskor:", membershipResult.error)
    return apiError("A csapattagságot nem sikerült ellenőrizni.", 500)
  }
  if (membershipResult.data) return NextResponse.json({ ok: true, alreadyMember: true })

  // A meghívó a belépéshez használt címre szól: elfogadáskor ezt hasonlítjuk össze.
  const email = accountResult.data.user?.email
  if (!email) return apiError("A jelentkezőhöz nem tartozik használható e-mail-cím.", 400)

  const name = String(profileResult.data?.full_name ?? "").trim() || null
  const result = await inviteToTeam({ adminClient, supabaseUrl, captain, boat, email, invitedName: name })
  if (!result.ok) return apiError(result.error, result.status)
  return NextResponse.json({ ok: true, alreadyMember: false, email })
}
