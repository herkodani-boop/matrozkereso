import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, requireUser } from "@/lib/api-request"
import { readInviteCode } from "@/lib/invite-link"
import { findBoatByCode, loadJoinStatus, type JoinStatus } from "@/lib/team-join"
import { notifyCaptainOfRequests, sendWelcomeLetters } from "@/lib/team-letters"

// Ennyi kérést indíthat egy fiók 24 óra alatt.
const DAILY_REQUEST_LIMIT = 10

// Csatlakozás a meghívó linkről. request nélkül csak megnézi, hol tart a felvétel; request: true küldi el a
// kérést. A csapattagok látják egymás elérhetőségét, ezért a kapitánynak jóvá kell hagynia.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A csatlakozáshoz be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const code = readInviteCode(body?.code)
  if (!code) return apiError("Érvénytelen meghívó link.", 400)

  const answer = (status: JoinStatus, hasAvatar = true) => NextResponse.json({ ok: true, status, hasAvatar })
  try {
    const boat = await findBoatByCode(adminClient, code)
    if (!boat) return apiError("Ez a meghívó link már nem él. Kérj újat a kapitánytól.", 404, "LINK_INVALID")

    const [status, profileResult] = await Promise.all([
      loadJoinStatus(adminClient, { id: boat.id, captainId: boat.user_id }, user.id),
      adminClient.from("users").select("avatar_url").eq("id", user.id).maybeSingle(),
    ])
    if (profileResult.error) throw profileResult.error
    const hasAvatar = Boolean(profileResult.data?.avatar_url)
    if (body?.request !== true || status !== "none") return answer(status, hasAvatar)
    if (!profileResult.data) return apiError("Előbb egészítsd ki a profilodat, utána csatlakozhatsz.", 409, "PROFILE_MISSING")

    // Akit a kapitány e-mailben már meghívott, azt nem kell még egyszer jóváhagynia.
    const { data: invitation, error: invitationError } = await adminClient
      .from("boat_team_invitations")
      .select("token")
      .eq("boat_id", boat.id)
      .eq("invitee_email", user.email?.trim().toLowerCase() ?? "")
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle()
    if (invitationError) throw invitationError
    if (invitation) {
      const { error } = await adminClient.rpc("accept_boat_team_invitation", { p_token: invitation.token, p_user_id: user.id })
      if (error) throw error
      await sendWelcomeLetters(adminClient, boat, [user.id])
      return answer("member", hasAvatar)
    }

    const { count, error: countError } = await adminClient
      .from("boat_join_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", new Date(Date.now() - 86_400_000).toISOString())
    if (countError) throw countError
    if ((count ?? 0) >= DAILY_REQUEST_LIMIT) return apiError("Ma már túl sok csapathoz kérted a felvételedet. Próbáld újra holnap.", 429)

    const { error: saveError } = await adminClient.from("boat_join_requests").upsert(
      { boat_id: boat.id, user_id: user.id, status: "pending", created_at: new Date().toISOString(), decided_at: null, captain_notified_at: null },
      { onConflict: "boat_id,user_id" },
    )
    if (saveError) throw saveError
    await notifyCaptainOfRequests(adminClient, boat)
    return answer("pending", hasAvatar)
  } catch (error) {
    console.error("Csatlakozási hiba a meghívó linkről:", error)
    return apiError("A csatlakozás most nem sikerült. Próbáld újra.", 500)
  }
}
