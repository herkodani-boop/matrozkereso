import { NextResponse, type NextRequest } from "next/server"
import { apiError, findOwnBoat, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { sendWelcomeLetters } from "@/lib/team-letters"

export const maxDuration = 30

const SIGN_IN = "A kérésekhez be kell jelentkezned."
const FORBIDDEN = "Csak a saját hajód csapatáról dönthetsz."
const MAX_DECISIONS = 50
// A csengőben ennyi ideig nem jelezzük külön azt, akit a kapitány maga vett fel.
const RECENT_DAYS = 14

// A meghívó linkről érkezett, döntésre váró kérések a kapitánynak.
export async function GET(request: NextRequest) {
  const auth = await requireUser(request, SIGN_IN)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const boatId = readUuid(request.nextUrl.searchParams.get("boatId"))
  if (!boatId) return apiError("Érvénytelen kérés.", 400)
  try {
    if (!(await findOwnBoat(adminClient, boatId, user.id))) return apiError(FORBIDDEN, 403)
    const { data, error } = await adminClient
      .from("boat_join_requests")
      .select("id, user_id, status, created_at")
      .eq("boat_id", boatId)
      .or(`status.eq.pending,and(status.eq.approved,decided_at.gte.${new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString()})`)
      .order("created_at")
    if (error) throw error
    const pending = (data ?? []).filter((row) => row.status === "pending")
    const userIds = pending.map((row) => String(row.user_id))
    const [profilesResult, formerResult] = userIds.length > 0
      ? await Promise.all([
          adminClient.from("users").select("id, full_name, avatar_url, level").in("id", userIds).eq("is_deleted", false).eq("is_banned", false),
          adminClient.from("boat_team_members").select("user_id").eq("boat_id", boatId).eq("status", "removed").in("user_id", userIds),
        ])
      : [{ data: [], error: null }, { data: [], error: null }]
    if (profilesResult.error ?? formerResult.error) throw profilesResult.error ?? formerResult.error
    const profileById = new Map((profilesResult.data ?? []).map((row) => [String(row.id), row]))
    const former = new Set((formerResult.data ?? []).map((row) => String(row.user_id)))

    return NextResponse.json({
      requests: pending.flatMap((row) => {
        const profile = profileById.get(String(row.user_id))
        return profile
          ? [{
              id: String(row.id),
              userId: String(row.user_id),
              name: String(profile.full_name ?? "").trim() || "Egy vitorlázó",
              avatarUrl: (profile.avatar_url as string | null) ?? null,
              level: (profile.level as string | null) ?? null,
              formerMember: former.has(String(row.user_id)),
              createdAt: String(row.created_at),
            }]
          : []
      }),
      approvedUserIds: (data ?? []).filter((row) => row.status === "approved").map((row) => String(row.user_id)),
    })
  } catch (error) {
    console.error("Csatlakozási kérések lekérdezési hiba:", error)
    return apiError("A csatlakozási kéréseket nem sikerült betölteni.", 500)
  }
}

// Döntés egy vagy több kérésről. A felvettek adatait visszaadja, hogy a lista újratöltés nélkül frissüljön.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, SIGN_IN)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const boatId = readUuid(body?.boatId)
  const decision = body?.decision
  const requestIds = Array.isArray(body?.requestIds) ? Array.from(new Set(body.requestIds.map(readUuid).filter((id): id is string => id !== null))) : []
  if (!boatId || requestIds.length === 0 || requestIds.length > MAX_DECISIONS || (decision !== "approve" && decision !== "reject")) {
    return apiError("Érvénytelen kérés.", 400)
  }

  try {
    const boat = await findOwnBoat(adminClient, boatId, user.id)
    if (!boat) return apiError(FORBIDDEN, 403)

    if (decision === "reject") {
      const { data, error } = await adminClient
        .from("boat_join_requests")
        .update({ status: "rejected", decided_at: new Date().toISOString() })
        .eq("boat_id", boatId)
        .in("id", requestIds)
        .eq("status", "pending")
        .select("id, user_id")
      if (error) throw error
      const rejected = data ?? []
      if (rejected.length > 0) {
        const { error: noticeError } = await adminClient
          .from("crew_notices")
          .insert(rejected.map((row) => ({ user_id: row.user_id, kind: "join-rejected", boat_name: boat.name })))
        if (noticeError) console.error("Az elutasítás értesítési hibája:", noticeError)
      }
      return NextResponse.json({ ok: true, decidedIds: rejected.map((row) => String(row.id)), members: [], failed: 0 })
    }

    const { data: pending, error: pendingError } = await adminClient
      .from("boat_join_requests")
      .select("id, user_id")
      .eq("boat_id", boatId)
      .in("id", requestIds)
      .eq("status", "pending")
    if (pendingError) throw pendingError
    const approved: { id: string; userId: string; memberId: string }[] = []
    for (const row of pending ?? []) {
      const { data: memberId, error } = await adminClient.rpc("approve_boat_join_request", { p_request_id: row.id, p_captain_id: user.id })
      if (error) console.error("Felvételi hiba a meghívó linkről:", error)
      else approved.push({ id: String(row.id), userId: String(row.user_id), memberId: String(memberId) })
    }
    if (approved.length === 0 && (pending ?? []).length > 0) return apiError("A felvétel most nem sikerült. Próbáld újra.", 500)

    const { data: profiles, error: profilesError } = approved.length > 0
      ? await adminClient.from("users").select("id, full_name, avatar_url, phone, email").in("id", approved.map((row) => row.userId))
      : { data: [], error: null }
    if (profilesError) console.error("A felvett tagok profiljának lekérdezési hibája:", profilesError)
    const profileById = new Map((profiles ?? []).map((row) => [String(row.id), row]))
    await sendWelcomeLetters(adminClient, boat, approved.map((row) => row.userId))

    return NextResponse.json({
      ok: true,
      decidedIds: approved.map((row) => row.id),
      members: approved.map((row) => {
        const profile = profileById.get(row.userId)
        return {
          id: row.memberId,
          userId: row.userId,
          name: String(profile?.full_name ?? "").trim() || "Új csapattag",
          email: String(profile?.email ?? ""),
          avatarUrl: (profile?.avatar_url as string | null) ?? null,
          phone: (profile?.phone as string | null) ?? null,
        }
      }),
      failed: (pending ?? []).length - approved.length,
    })
  } catch (error) {
    console.error("Döntési hiba a csatlakozási kérésekről:", error)
    return apiError("A döntést nem sikerült elmenteni. Próbáld újra.", 500)
  }
}
