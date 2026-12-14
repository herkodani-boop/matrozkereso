import type { SupabaseClient } from "@supabase/supabase-js"
import { ANSWER_DAYS, JOIN_DAYS, answerRates, joinRate, type AttendeeRow, type EventRow, type InvitationRow, type MemberRow, type Ratio } from "@/lib/admin-stats"
import { isClaudeError } from "@/lib/claude-error"
import { selectAll, selectByIds } from "@/lib/team-mail-data"

// A próbaüzem (elesites.md, 7. pont) mércéi csapatonként a heti jelentéshez. A service role klienssel fut. Az
// eredményben csak hajónév és számok vannak, mert Claude is megkapja: cím, név és azonosító nem kerülhet bele.

const DAY_MS = 86_400_000
// Ennyi embertől (a kapitánnyal együtt, mint a felület csapatlétszáma) számít csapatnak egy hajó.
export const TRIAL_TEAM_SIZE = 3

export type TrialTeam = {
  name: string
  // Létszám a kapitánnyal együtt.
  size: number
  // E-mailben meghívottak (egy cím egyszer, a visszavontak nélkül), és közülük hányan léptek be eddig.
  invited: number
  accepted: number
  // Meghívó linken kért és jóváhagyott csatlakozás; ennek nincs „meghívás” időpontja, ezért nincs benne az arányban.
  linkJoins: number
  events: number
  newEvents: number
  // A héten lejárt határidejű meghívók és események, illetve minden lejárt határidejű.
  join: { week: Ratio; total: Ratio }
  answers: { week: Ratio; total: Ratio }
  errors: number
  feedback: number
}

export type TrialStats = {
  teams: TrialTeam[]
  // A küszöb alatti hajók, amelyeknek van meghívottja: a rossz belépési arány miatt se tűnjön el csapat.
  small: { boats: number; invited: number; accepted: number }
  // A hét összes hibája; a legtöbbről nem látszik, melyik csapaté.
  weekErrors: number
}

export type TrialBoat = { id: string; user_id: string; name: string | null }
export type TrialInvitation = InvitationRow & { boat_id: string; invitee_email: string }
export type TrialEvent = EventRow & { is_deleted: boolean }
export type TrialInput = {
  boats: TrialBoat[]
  members: MemberRow[]
  invitations: TrialInvitation[]
  linkJoins: { boat_id: string }[]
  events: TrialEvent[]
  attendees: AttendeeRow[]
  ads: { id: string; boat_id: string | null }[]
  errors: { message: string; detail: string | null; page_path: string | null }[]
  feedback: { user_id: string | null }[]
}

// Egy cím egy meghívott: ha elfogadta, az a sor számít, különben a legutóbbi.
function onePerPerson(invitations: TrialInvitation[]) {
  const people = new Map<string, TrialInvitation>()
  for (const invitation of invitations) {
    if (invitation.status === "cancelled") continue
    const key = invitation.invitee_email.toLowerCase()
    const kept = people.get(key)
    const better = !kept || (!kept.accepted_at && (Boolean(invitation.accepted_at) || Date.parse(invitation.created_at) > Date.parse(kept.created_at)))
    if (better) people.set(key, invitation)
  }
  return Array.from(people.values())
}

export function trialStats(input: TrialInput, now: Date): TrialStats {
  const weekAgo = now.getTime() - 7 * DAY_MS
  // A héten járt le a határideje annak, ami a határidő + 7 napnál nem régebbi (a mérhetőséget a számítás szűri).
  const dueThisWeek = (createdAt: string, days: number) => Date.parse(createdAt) > weekAgo - days * DAY_MS
  const stats: TrialStats = { teams: [], small: { boats: 0, invited: 0, accepted: 0 }, weekErrors: input.errors.length }

  for (const boat of input.boats) {
    const members = input.members.filter((member) => member.boat_id === boat.id && member.user_id && member.user_id !== boat.user_id)
    const invitations = onePerPerson(input.invitations.filter((invitation) => invitation.boat_id === boat.id))
    const size = members.length + 1
    const accepted = invitations.filter((invitation) => invitation.accepted_at).length
    if (size < TRIAL_TEAM_SIZE) {
      if (invitations.length === 0) continue
      stats.small.boats += 1
      stats.small.invited += invitations.length
      stats.small.accepted += accepted
      continue
    }

    const allEvents = input.events.filter((event) => event.boat_id === boat.id)
    const events = allEvents.filter((event) => !event.is_deleted)
    const owners = new Map([[boat.id, boat.user_id]])
    const onTime = (rows: TrialEvent[]) => answerRates(rows, members, input.attendees, owners, now).onTime
    // A hibanapló nem tárol felhasználót, ezért csak az a hiba köthető csapathoz, amelyikben szerepel a hajó, egy
    // eseménye, hirdetése vagy tagja azonosítója (a hirdetés oldalának címében az azonosító első 8 jele).
    const boatAds = input.ads.filter((ad) => ad.boat_id === boat.id)
    const userIds = [boat.user_id, ...members.map((member) => member.user_id!)]
    const ids = [boat.id, ...userIds, ...allEvents.map((event) => event.id), ...boatAds.map((ad) => ad.id)]
    const slugEnds = boatAds.map((ad) => `-${ad.id.slice(0, 8)}`)
    const errors = input.errors.filter((error) => {
      const text = `${error.message} ${error.detail ?? ""} ${error.page_path ?? ""}`
      return ids.some((id) => text.includes(id)) || slugEnds.some((end) => error.page_path?.endsWith(end))
    }).length

    stats.teams.push({
      name: boat.name?.trim() || "Névtelen hajó",
      size,
      invited: invitations.length,
      accepted,
      linkJoins: input.linkJoins.filter((row) => row.boat_id === boat.id).length,
      events: events.length,
      newEvents: events.filter((event) => Date.parse(event.created_at) > weekAgo).length,
      join: { week: joinRate(invitations.filter((invitation) => dueThisWeek(invitation.created_at, JOIN_DAYS)), now), total: joinRate(invitations, now) },
      answers: { week: onTime(events.filter((event) => dueThisWeek(event.created_at, ANSWER_DAYS))), total: onTime(events) },
      errors,
      feedback: input.feedback.filter((row) => row.user_id && userIds.includes(row.user_id)).length,
    })
  }
  stats.teams.sort((first, second) => second.size - first.size || first.name.localeCompare(second.name, "hu"))
  return stats
}

export async function loadTrialStats(adminClient: SupabaseClient, now: Date): Promise<TrialStats> {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS).toISOString()
  const [boats, members, invitations, linkJoins, events, ads, errors, feedback] = await Promise.all([
    selectAll<TrialBoat>((from, to) => adminClient.from("boats").select("id, user_id, name").eq("is_deleted", false).order("id").range(from, to)),
    selectAll<MemberRow>((from, to) => adminClient.from("boat_team_members").select("boat_id, user_id, accepted_at").eq("status", "active").order("id").range(from, to)),
    selectAll<TrialInvitation>((from, to) => adminClient.from("boat_team_invitations").select("boat_id, invitee_email, created_at, accepted_at, status").order("id").range(from, to)),
    selectAll<{ boat_id: string }>((from, to) => adminClient.from("boat_join_requests").select("boat_id").eq("status", "approved").order("id").range(from, to)),
    // A törölt események is kellenek: a rájuk mutató hiba attól még a csapaté.
    selectAll<TrialEvent>((from, to) => adminClient.from("boat_events").select("id, boat_id, created_at, is_deleted").order("id").range(from, to)),
    selectAll<{ id: string; boat_id: string | null }>((from, to) => adminClient.from("ads").select("id, boat_id").order("id").range(from, to)),
    selectAll<TrialInput["errors"][number]>((from, to) => adminClient.from("app_errors").select("message, detail, page_path").gte("created_at", weekAgo).order("id").range(from, to)),
    selectAll<{ user_id: string | null }>((from, to) => adminClient.from("test_feedback").select("user_id").gte("created_at", weekAgo).order("id").range(from, to)),
  ])
  const attendees = await selectByIds<AttendeeRow>(events.filter((event) => !event.is_deleted).map((event) => event.id), (chunk, from, to) =>
    adminClient.from("boat_event_attendees").select("event_id, user_id, status, created_at").in("event_id", chunk).order("id").range(from, to))
  // A Claude-hibák az üzemeltetéséi, a napi jelentés külön figyelmeztet rájuk.
  return trialStats({ boats, members, invitations, linkJoins, events, attendees, ads, errors: errors.filter((row) => !isClaudeError(row.message)), feedback }, now)
}
