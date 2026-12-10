import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { sendWelcomeLetters } from "@/lib/team-letters"

// Az e-mailben kapott csapatmeghívó elfogadása. A meghívó egy címre szól, ezért csak azzal a fiókkal fogadható el.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A meghívás elfogadásához be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const token = readUuid((await readJsonBody(request))?.token)
  if (!token) return apiError("Hiányzó vagy hibás meghívó.", 400)

  const { data: invitation, error: invitationError } = await adminClient
    .from("boat_team_invitations")
    .select("invitee_email, boat_id")
    .eq("token", token)
    .maybeSingle()
  if (invitationError) {
    console.error("Csapatmeghívás ellenőrzési hiba:", invitationError)
    return apiError("A meghívás ellenőrzése nem sikerült.", 500)
  }
  if (!invitation) return apiError("A meghívás nem létezik vagy lejárt.", 404)

  const signedInEmail = user.email?.trim().toLowerCase() ?? ""
  if (!signedInEmail || signedInEmail !== String(invitation.invitee_email ?? "").trim().toLowerCase()) {
    return apiError("Ez a meghívó másik e-mail-címre szól. A folytatáshoz jelentkezz be vagy regisztrálj a meghívott e-mail-címmel.", 403, "INVITATION_EMAIL_MISMATCH")
  }

  const [membershipResult, boatResult] = await Promise.all([
    adminClient.from("boat_team_members").select("id").eq("boat_id", invitation.boat_id).eq("user_id", user.id).eq("status", "active").maybeSingle(),
    adminClient.from("boats").select("id, name, user_id").eq("id", invitation.boat_id).maybeSingle(),
  ])
  if (membershipResult.error ?? boatResult.error) {
    console.error("Meglévő csapattagság lekérdezési hiba:", membershipResult.error ?? boatResult.error)
    return apiError("A meglévő csapattagság ellenőrzése nem sikerült.", 500)
  }

  const { data: memberId, error } = await adminClient.rpc("accept_boat_team_invitation", { p_token: token, p_user_id: user.id })
  // A függvény magyarul, a felhasználónak szóló szöveggel jelzi, ha a meghívó lejárt vagy visszavonták.
  if (error) return apiError(error.message, 400)

  const emailSent = membershipResult.data || !boatResult.data ? null : (await sendWelcomeLetters(adminClient, boatResult.data, [user.id])) === 1
  return NextResponse.json({ ok: true, memberId, emailSent })
}
