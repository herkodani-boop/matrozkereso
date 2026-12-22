import type { SupabaseClient } from "@supabase/supabase-js"
import type { AnswersByEvent, EventSnapshot, EventUpdate, MailEvent, MailPreferences, MailTeam } from "@/lib/team-digest"

// A csapatlevelek adatai az adatbázisból. A service role klienssel fut, ezért a törölt és letiltott sorokat
// itt szűrjük ki. Hibánál kivételt dob, a hívó kezeli.

const PAGE_SIZE = 1000
// Ennyi azonosító fér el biztonságosan egy lekérdezés címében.
const ID_CHUNK = 100

type Result<T> = PromiseLike<{ data: T[] | null; error: unknown }>

// Az adatbázis egyszerre legfeljebb 1000 sort ad vissza, ezért laponként olvasunk.
export async function selectAll<T>(page: (from: number, to: number) => Result<T>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if ((data ?? []).length < PAGE_SIZE) return rows
  }
}

export async function selectByIds<T>(ids: Iterable<string>, query: (chunk: string[], from: number, to: number) => Result<T>): Promise<T[]> {
  const unique = Array.from(new Set(ids))
  const rows: T[] = []
  for (let start = 0; start < unique.length; start += ID_CHUNK) {
    const chunk = unique.slice(start, start + ID_CHUNK)
    rows.push(...(await selectAll<T>((from, to) => query(chunk, from, to))))
  }
  return rows
}

const iso = (value: string) => new Date(value).toISOString()

type SnapshotRow = { title: string | null; type: string | null; start_date: string; end_date: string | null; meeting_time: string | null; location: string | null }

function toSnapshot(row: SnapshotRow): EventSnapshot {
  return {
    title: row.title?.trim() || "Esemény",
    type: row.type ?? "",
    startDate: String(row.start_date),
    endDate: row.end_date ?? null,
    meetingTime: row.meeting_time ?? null,
    location: row.location?.trim() ?? "",
  }
}

type EventRow = SnapshotRow & { id: string; boat_id: string }

export async function loadUpcomingEvents(adminClient: SupabaseClient, todayKey: string, boatIds?: string[]) {
  const rows = await selectAll<EventRow>((from, to) => {
    let query = adminClient
      .from("boat_events")
      .select("id, boat_id, title, type, start_date, end_date, meeting_time, location")
      .eq("is_deleted", false)
      .or(`end_date.gte.${todayKey},and(end_date.is.null,start_date.gte.${todayKey})`)
      .order("start_date")
      .order("id")
      .range(from, to)
    if (boatIds) query = query.in("boat_id", boatIds)
    return query
  })
  return rows
}

type UpdateRow = {
  id: number
  event_id: string
  boat_id: string
  boat_name: string
  kind: EventUpdate["kind"]
  snapshot: SnapshotRow
  affected_ids: string[]
  going_ids: string[]
  created_at: string
  urgent_sent_at: string | null
}

export function toEventUpdate(row: UpdateRow): EventUpdate {
  return {
    id: row.id,
    eventId: row.event_id,
    boatId: row.boat_id,
    boatName: row.boat_name,
    kind: row.kind,
    snapshot: toSnapshot(row.snapshot),
    affectedIds: row.affected_ids ?? [],
    goingIds: row.going_ids ?? [],
    createdAt: iso(row.created_at),
    urgentSentAt: row.urgent_sent_at ? iso(row.urgent_sent_at) : null,
  }
}

export const UPDATE_COLUMNS = "id, event_id, boat_id, boat_name, kind, snapshot, affected_ids, going_ids, created_at, urgent_sent_at"

// Az eseményekhez tartozó hajók, csapatok és válaszok. withDeleted: a most törölt hajó csapata is kell, hogy az
// eseményei elmaradásáról levelet kapjon.
export async function loadTeams(adminClient: SupabaseClient, rows: EventRow[], extraBoatIds: string[] = [], { withDeleted = false } = {}) {
  const boatIds = [...rows.map((row) => String(row.boat_id)), ...extraBoatIds]
  const [boats, members, attendees] = await Promise.all([
    selectByIds<{ id: string; name: string | null; user_id: string }>(boatIds, (chunk, from, to) => {
      const query = adminClient.from("boats").select("id, name, user_id").in("id", chunk).order("id").range(from, to)
      return withDeleted ? query : query.eq("is_deleted", false)
    }),
    selectByIds<{ boat_id: string; user_id: string | null; accepted_at: string | null }>(boatIds, (chunk, from, to) =>
      adminClient.from("boat_team_members").select("boat_id, user_id, accepted_at").in("boat_id", chunk).eq("status", "active").order("id").range(from, to)),
    selectByIds<{ event_id: string; user_id: string; status: string }>(rows.map((row) => String(row.id)), (chunk, from, to) =>
      adminClient.from("boat_event_attendees").select("event_id, user_id, status").in("event_id", chunk).order("id").range(from, to)),
  ])

  const boatById = new Map(boats.map((boat) => [String(boat.id), boat]))
  const teams: MailTeam[] = boats.map((boat) => ({
    boatId: String(boat.id),
    captainId: String(boat.user_id),
    members: members
      .filter((member) => String(member.boat_id) === String(boat.id) && member.user_id && member.user_id !== boat.user_id)
      .map((member) => ({ userId: String(member.user_id), since: member.accepted_at ? iso(member.accepted_at) : null })),
  }))
  const events: MailEvent[] = rows
    .filter((row) => boatById.has(String(row.boat_id)))
    .map((row) => ({ ...toSnapshot(row), id: String(row.id), boatId: String(row.boat_id), boatName: boatById.get(String(row.boat_id))?.name?.trim() || "Hajó" }))
  const answers: AnswersByEvent = new Map()
  for (const row of attendees) {
    const byUser = answers.get(String(row.event_id)) ?? new Map<string, string>()
    byUser.set(String(row.user_id), row.status)
    answers.set(String(row.event_id), byUser)
  }
  return { teams, events, answers }
}

export async function loadPreferences(adminClient: SupabaseClient, userIds?: Iterable<string>) {
  type Row = { user_id: string; daily_digest: boolean; urgent: boolean }
  const columns = "user_id, daily_digest, urgent"
  const rows = userIds
    ? await selectByIds<Row>(userIds, (chunk, from, to) => adminClient.from("email_preferences").select(columns).in("user_id", chunk).order("user_id").range(from, to))
    : await selectAll<Row>((from, to) => adminClient.from("email_preferences").select(columns).order("user_id").range(from, to))
  return new Map<string, MailPreferences>(rows.map((row) => [String(row.user_id), { daily: row.daily_digest, urgent: row.urgent }]))
}

export type MailPerson = { id: string; email: string; name: string | null; phone: string | null }

// Akiknek levelet küldhetünk: a letiltott és törölt fiókok kimaradnak.
export async function loadPeople(adminClient: SupabaseClient, userIds: Iterable<string>) {
  const rows = await selectByIds<{ id: string; email: string | null; full_name: string | null; phone: string | null }>(userIds, (chunk, from, to) =>
    adminClient.from("users").select("id, email, full_name, phone").in("id", chunk).eq("is_deleted", false).eq("is_banned", false).order("id").range(from, to))
  return new Map<string, MailPerson>(
    rows
      .filter((row) => row.email?.trim())
      .map((row) => [String(row.id), { id: String(row.id), email: String(row.email).trim(), name: row.full_name?.trim() || null, phone: row.phone?.trim() || null }]),
  )
}
