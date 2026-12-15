import type { SupabaseClient } from "@supabase/supabase-js"
import { budapestDateKey } from "@/lib/event-format"
import { selectAll, selectByIds } from "@/lib/team-mail-data"

// Az admin oldal számai: a próbaüzem két mércéje (elesites.md, 7. pont) és az oldal forgalma. A service role
// klienssel fut, csak adminnak (app/api/admin/stats).

const DAY_MS = 86_400_000
// A meghívó után ennyi nap alatt kell belépni, az eseményre ennyi nap alatt kell válaszolni.
export const JOIN_DAYS = 7
export const ANSWER_DAYS = 5
// Ennyi napra visszamenőleg nézzük a meghívókat és az eseményeket.
export const LOOKBACK_DAYS = 60
// A próbaüzem célja mindkét mércére.
export const TRIAL_TARGET = 0.7
const FEEDBACK_SHOWN = 5

export type Ratio = { part: number; whole: number }

export type AdminStats = {
  generatedAt: string
  users: { total: number; new7: number; new30: number; captains: number }
  teams: { boats: number; withTeam: number; members: number; joined30: number }
  // Az e-mailes meghívók; a linkes belépést a csatlakozási kérések mutatják.
  invites: Ratio & { linkJoins30: number; pendingRequests: number }
  answers: { events: number; answered: Ratio; onTime: Ratio }
  listings: { open: number; new30: number }
  applications: { last30: number; accepted30: number; pending: number }
  reports: { pending: number; oldestPendingAt: string | null }
  ops: { lastRun: { runOn: string; finishedAt: string | null; failedSteps: string[] } | null; errors24h: number; feedback7d: number }
  feedback: { message: string; pagePath: string | null; userEmail: string | null; createdAt: string }[]
}

export type InvitationRow = { created_at: string; accepted_at: string | null; status: string }

// A legalább egy hete kiküldött meghívókból hánnyal léptek be egy héten belül. A visszavont meghívó nem számít.
export function joinRate(invitations: InvitationRow[], now: Date): Ratio {
  const limit = JOIN_DAYS * DAY_MS
  const rate = { part: 0, whole: 0 }
  for (const invitation of invitations) {
    const sentAt = Date.parse(invitation.created_at)
    if (invitation.status === "cancelled" || now.getTime() - sentAt < limit) continue
    rate.whole += 1
    if (invitation.accepted_at && Date.parse(invitation.accepted_at) - sentAt <= limit) rate.part += 1
  }
  return rate
}

export type EventRow = { id: string; boat_id: string; created_at: string; start_date?: string | null; end_date?: string | null }
export type MemberRow = { boat_id: string; user_id: string | null; accepted_at: string | null }
export type AttendeeRow = { event_id: string; user_id: string; status: string; created_at: string }

// Az eseményekre várt válaszok a csapat tagjaitól (a kapitányon kívül). Az 5 nap az esemény felvételétől számít, aki
// később lépett be, annál a belépésétől; aki az esemény lezajlása után lépett be, attól nem várunk választ. Csak a
// lejárt határidejűt nézzük, hogy mindenkinek legyen ideje. Határidőn belülinek a válasz sorának létrejöttét vesszük:
// aki később átírja a válaszát, az is időben válaszolt. startedAfter: csak az ennél később indult határidők.
export function answerRates(events: EventRow[], members: MemberRow[], attendees: AttendeeRow[], owners: Map<string, string>, now: Date, startedAfter = -Infinity) {
  const limit = ANSWER_DAYS * DAY_MS
  const answers = new Map(attendees.filter((row) => row.status === "confirmed" || row.status === "declined").map((row) => [`${row.event_id}:${row.user_id}`, Date.parse(row.created_at)]))
  const result = { events: 0, answered: { part: 0, whole: 0 }, onTime: { part: 0, whole: 0 } }
  for (const event of events) {
    if (!owners.has(event.boat_id)) continue
    const createdAt = Date.parse(event.created_at)
    const lastDay = event.end_date ?? event.start_date
    let expected = 0
    for (const member of members) {
      if (member.boat_id !== event.boat_id || !member.user_id || member.user_id === owners.get(event.boat_id) || !member.accepted_at) continue
      const joinedAt = Date.parse(member.accepted_at)
      if (joinedAt > createdAt && lastDay && budapestDateKey(new Date(joinedAt)) > lastDay) continue
      const from = Math.max(createdAt, joinedAt)
      if (now.getTime() - from < limit || from <= startedAfter) continue
      expected += 1
      const answeredAt = answers.get(`${event.id}:${member.user_id}`)
      result.answered.whole += 1
      result.onTime.whole += 1
      if (answeredAt === undefined) continue
      result.answered.part += 1
      if (answeredAt - from <= limit) result.onTime.part += 1
    }
    if (expected > 0) result.events += 1
  }
  return result
}

function count(result: { count: number | null; error: unknown }) {
  if (result.error) throw result.error
  return result.count ?? 0
}

export async function loadAdminStats(adminClient: SupabaseClient, now = new Date()): Promise<AdminStats> {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString()
  const todayKey = budapestDateKey(now)
  const head = { count: "exact" as const, head: true }
  const users = () => adminClient.from("users").select("id", head).eq("is_deleted", false).eq("is_banned", false)

  const [
    usersTotal, usersNew7, usersNew30, boats, members, invitations, linkJoins30, pendingRequests, events,
    openListings, newListings, applications30, accepted30, pendingApplications, pendingReports, pendingUserReports, lastRun, errors24h, feedback7d, feedback,
  ] = await Promise.all([
    users(),
    users().gte("created_at", ago(7)),
    users().gte("created_at", ago(30)),
    selectAll<{ id: string; user_id: string }>((from, to) => adminClient.from("boats").select("id, user_id").eq("is_deleted", false).order("id").range(from, to)),
    selectAll<MemberRow>((from, to) => adminClient.from("boat_team_members").select("boat_id, user_id, accepted_at").eq("status", "active").order("id").range(from, to)),
    selectAll<InvitationRow>((from, to) => adminClient.from("boat_team_invitations").select("created_at, accepted_at, status").gte("created_at", ago(LOOKBACK_DAYS)).order("id").range(from, to)),
    adminClient.from("boat_join_requests").select("id", head).eq("status", "approved").gte("decided_at", ago(30)),
    adminClient.from("boat_join_requests").select("id", head).eq("status", "pending"),
    selectAll<EventRow>((from, to) => adminClient.from("boat_events").select("id, boat_id, created_at, start_date, end_date").eq("is_deleted", false).gte("created_at", ago(LOOKBACK_DAYS)).order("id").range(from, to)),
    adminClient
      .from("ads")
      .select("id", head)
      .eq("is_active", true)
      .eq("is_deleted", false)
      .is("cancelled_at", null)
      .or(`and(commitment.eq.egy-verseny,start_date.gte.${todayKey}),and(commitment.eq.szezon,end_date.gte.${todayKey})`),
    adminClient.from("ads").select("id", head).gte("created_at", ago(30)),
    adminClient.from("applications").select("id", head).gte("created_at", ago(30)),
    adminClient.from("applications").select("id", head).eq("status", "accepted").gte("created_at", ago(30)),
    adminClient.from("applications").select("id", head).eq("status", "pending"),
    adminClient.from("ad_reports").select("created_at", { count: "exact" }).eq("evaluation_status", "pending").eq("is_deleted", false).order("created_at").limit(1),
    adminClient.from("user_reports").select("created_at", { count: "exact" }).eq("evaluation_status", "pending").order("created_at").limit(1),
    adminClient.from("job_runs").select("run_on, finished_at, result").order("started_at", { ascending: false }).limit(1).maybeSingle(),
    adminClient.from("app_errors").select("id", head).gte("created_at", ago(1)),
    adminClient.from("test_feedback").select("id", head).gte("created_at", ago(7)),
    adminClient.from("test_feedback").select("message, page_path, user_email, created_at").order("created_at", { ascending: false }).limit(FEEDBACK_SHOWN),
  ])

  const owners = new Map(boats.map((boat) => [String(boat.id), String(boat.user_id)]))
  const teamMembers = members.filter((member) => owners.has(String(member.boat_id)) && member.user_id !== owners.get(String(member.boat_id)))
  const attendees = await selectByIds<AttendeeRow>(events.map((event) => event.id), (chunk, from, to) =>
    adminClient.from("boat_event_attendees").select("event_id, user_id, status, created_at").in("event_id", chunk).order("id").range(from, to))
  if (pendingReports.error) throw pendingReports.error
  if (pendingUserReports.error) throw pendingUserReports.error
  if (lastRun.error) throw lastRun.error
  if (feedback.error) throw feedback.error
  const run = lastRun.data as { run_on: string; finished_at: string | null; result: { failedSteps?: string[] } | null } | null

  return {
    generatedAt: now.toISOString(),
    users: { total: count(usersTotal), new7: count(usersNew7), new30: count(usersNew30), captains: new Set(owners.values()).size },
    teams: {
      boats: owners.size,
      withTeam: new Set(teamMembers.map((member) => member.boat_id)).size,
      members: teamMembers.length,
      joined30: teamMembers.filter((member) => member.accepted_at && Date.parse(member.accepted_at) >= now.getTime() - 30 * DAY_MS).length,
    },
    invites: { ...joinRate(invitations, now), linkJoins30: count(linkJoins30), pendingRequests: count(pendingRequests) },
    answers: answerRates(events, teamMembers, attendees, owners, now),
    listings: { open: count(openListings), new30: count(newListings) },
    applications: { last30: count(applications30), accepted30: count(accepted30), pending: count(pendingApplications) },
    reports: {
      pending: (pendingReports.count ?? 0) + (pendingUserReports.count ?? 0),
      oldestPendingAt: [pendingReports.data?.[0]?.created_at, pendingUserReports.data?.[0]?.created_at].filter((value): value is string => typeof value === "string").sort()[0] ?? null,
    },
    ops: {
      lastRun: run ? { runOn: run.run_on, finishedAt: run.finished_at, failedSteps: run.result?.failedSteps ?? [] } : null,
      errors24h: count(errors24h),
      feedback7d: count(feedback7d),
    },
    feedback: (feedback.data ?? []).map((row) => ({
      message: String(row.message),
      pagePath: (row.page_path as string | null) ?? null,
      userEmail: (row.user_email as string | null) ?? null,
      createdAt: String(row.created_at),
    })),
  }
}
