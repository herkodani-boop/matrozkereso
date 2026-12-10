import type { SupabaseClient } from "@supabase/supabase-js"
import { firstRow } from "@/lib/api-request"
import { budapestDateKey, givenName } from "@/lib/event-format"
import { toLinkState } from "@/lib/invite-link"

// Mit lát a meghívó link megnyitója, és hol tart a felvétele.

export type JoinInvite = {
  boat: { id: string; name: string; type: string; harbor: string; imageUrl: string | null; captainId: string }
  captainName: string
  crewCount: number
  events: { id: string; title: string; startDate: string; endDate: string | null; location: string }[]
}

// none: még nem kérte; member: már csapattag; captain: a saját hajója.
export type JoinStatus = "none" | "pending" | "rejected" | "member" | "captain"

// Elutasítás után ennyi ideig nem küldhető új kérés ugyanahhoz a hajóhoz.
const RETRY_AFTER_REJECTION_MS = 7 * 86_400_000
const EVENTS_SHOWN = 2

type BoatRow = { id: string; name: string | null; type: string | null; harbor: string | null; image_url: string | null; original_image_url: string | null; user_id: string; is_deleted: boolean }

// A hajó az élő link kódja alapján; lejárt vagy kikapcsolt linknél null. Adatbázishibánál kivételt dob.
export async function findBoatByCode(adminClient: SupabaseClient, code: string): Promise<BoatRow | null> {
  const { data, error } = await adminClient
    .from("boat_invite_links")
    .select("code, expires_at, disabled_at, boat:boats(id, name, type, harbor, image_url, original_image_url, user_id, is_deleted)")
    .eq("code", code)
    .maybeSingle()
  if (error) throw error
  if (!data || toLinkState(data).state !== "live") return null
  const boat = firstRow(data.boat as BoatRow | BoatRow[] | null)
  return boat && !boat.is_deleted ? boat : null
}

// Bejelentkezés nélkül is látszik, ezért csak annyi van benne, amennyi a döntéshez kell: elérhetőség nincs.
export async function loadJoinInvite(adminClient: SupabaseClient, code: string): Promise<JoinInvite | null> {
  const boat = await findBoatByCode(adminClient, code)
  if (!boat) return null
  const todayKey = budapestDateKey()
  const [captainResult, membersResult, eventsResult] = await Promise.all([
    adminClient.from("users").select("full_name").eq("id", boat.user_id).eq("is_deleted", false).eq("is_banned", false).maybeSingle(),
    adminClient.from("boat_team_members").select("id", { count: "exact", head: true }).eq("boat_id", boat.id).eq("status", "active").neq("user_id", boat.user_id),
    adminClient
      .from("boat_events")
      .select("id, title, start_date, end_date, location")
      .eq("boat_id", boat.id)
      .eq("is_deleted", false)
      .gte("start_date", todayKey)
      .order("start_date")
      .limit(EVENTS_SHOWN),
  ])
  const error = captainResult.error ?? membersResult.error ?? eventsResult.error
  if (error) throw error
  if (!captainResult.data) return null

  return {
    boat: {
      id: String(boat.id),
      name: boat.name?.trim() || "Hajó",
      type: boat.type?.trim() ?? "",
      harbor: boat.harbor?.trim() ?? "",
      imageUrl: boat.image_url ?? boat.original_image_url ?? null,
      captainId: String(boat.user_id),
    },
    captainName: givenName(captainResult.data.full_name) || "A kapitány",
    crewCount: (membersResult.count ?? 0) + 1,
    events: (eventsResult.data ?? []).map((row) => ({
      id: String(row.id),
      title: row.title?.trim() || "Esemény",
      startDate: String(row.start_date),
      endDate: (row.end_date as string | null) ?? null,
      location: row.location?.trim() ?? "",
    })),
  }
}

export async function loadJoinStatus(adminClient: SupabaseClient, boat: { id: string; captainId: string }, userId: string): Promise<JoinStatus> {
  if (boat.captainId === userId) return "captain"
  const [memberResult, requestResult] = await Promise.all([
    adminClient.from("boat_team_members").select("id").eq("boat_id", boat.id).eq("user_id", userId).eq("status", "active").maybeSingle(),
    adminClient.from("boat_join_requests").select("status, decided_at").eq("boat_id", boat.id).eq("user_id", userId).maybeSingle(),
  ])
  const error = memberResult.error ?? requestResult.error
  if (error) throw error
  if (memberResult.data) return "member"
  const request = requestResult.data
  if (request?.status === "pending") return "pending"
  if (request?.status === "rejected" && Date.now() - new Date(request.decided_at ?? 0).getTime() < RETRY_AFTER_REJECTION_MS) return "rejected"
  return "none"
}
