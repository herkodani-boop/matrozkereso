import { NextResponse, type NextRequest } from "next/server"
import { apiError, firstRow, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { inviteToTeam } from "@/lib/team-invitation"

export const maxDuration = 30

type BoatRow = { id: string; name: string | null; image_url: string | null; user_id: string }

// Korábbi csapattag visszahívása. Lehet, hogy ő maga lépett ki, ezért újra el kell fogadnia a meghívót.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A meghívás elküldéséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user: captain, adminClient, supabaseUrl } = auth.context

  const body = await readJsonBody(request)
  const memberId = readUuid(body?.memberId)
  if (!memberId) return apiError("Érvénytelen kérés.", 400)

  const { data: member, error: memberError } = await adminClient
    .from("boat_team_members")
    .select("id, user_id, email, display_name, status, boat:boats(id, name, image_url, user_id)")
    .eq("id", memberId)
    .maybeSingle()
  if (memberError) {
    console.error("Korábbi csapattag lekérdezési hiba:", memberError)
    return apiError("A csapattagot nem sikerült betölteni.", 500)
  }
  if (!member) return apiError("A csapattag nem található.", 404)

  const boat = firstRow(member.boat as BoatRow | BoatRow[] | null)
  if (!boat || boat.user_id !== captain.id) return apiError("Nincs jogosultságod ehhez a csapathoz.", 403)
  if (member.status === "active") return NextResponse.json({ ok: true, alreadyMember: true })
  if (member.status !== "removed" || !member.user_id) return apiError("Csak korábbi csapattagot hívhatsz vissza.", 409)

  const { data: account } = await adminClient.auth.admin.getUserById(String(member.user_id))
  const email = account.user?.email ?? String(member.email ?? "")
  if (!email) return apiError("A korábbi taghoz nem tartozik használható e-mail-cím.", 400)

  const result = await inviteToTeam({
    adminClient,
    supabaseUrl,
    captain,
    boat,
    email,
    invitedName: String(member.display_name ?? "").trim() || null,
  })
  if (!result.ok) return apiError(result.error, result.status)
  return NextResponse.json({ ok: true, alreadyMember: false, email })
}
