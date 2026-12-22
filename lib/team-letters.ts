import type { SupabaseClient } from "@supabase/supabase-js"
import { claimEmailQuota } from "@/lib/email-quota"
import { budapestDateKey } from "@/lib/event-format"
import { sendMails } from "@/lib/mailer"
import { sendPushes } from "@/lib/push"
import { urgentPush } from "@/lib/push-messages"
import { buildUrgentMails, isUrgent, type MailEvent } from "@/lib/team-digest"
import { loadPeople, loadPreferences, loadTeams, loadUpcomingEvents, toEventUpdate, UPDATE_COLUMNS } from "@/lib/team-mail-data"
import { renderJoinRequests, renderUrgent, renderWelcomeToTeam } from "@/lib/team-mail"

// Egy-egy csapat levelei: felvétel, csatlakozási kérés, sürgős változás. A napi összefoglaló a
// lib/daily-job.ts-ben van. A levél sosem állítja meg azt, ami miatt küldjük: hibánál csak naplózunk.

const WELCOME_EVENTS = 3
// A kérések egymás után érkeznek, amikor a kapitány bemásolja a linket: ennyi időn belül egy levél elég.
const CAPTAIN_PAUSE_MS = 3 * 3_600_000
// Ennél régebbi változásról a mentéskor már nem küldünk sürgős levelet, azt a napi összefoglaló viszi.
const URGENT_WINDOW_MS = 10 * 60_000

type BoatRow = { id: string; name: string | null; user_id: string }

// Levél az új csapattagoknak: ki a kapitány, és mi következik. Visszaadja, hány ment el.
export async function sendWelcomeLetters(adminClient: SupabaseClient, boat: BoatRow, userIds: string[]): Promise<number> {
  try {
    const rows = await loadUpcomingEvents(adminClient, budapestDateKey(), [boat.id])
    const [{ events, answers }, people] = await Promise.all([loadTeams(adminClient, rows, [boat.id]), loadPeople(adminClient, [...userIds, boat.user_id])])
    const captain = people.get(boat.user_id)
    const mails = userIds.flatMap((userId) => {
      const person = people.get(userId)
      if (!person) return []
      const unanswered = events.filter((event) => !["confirmed", "declined"].includes(answers.get(event.id)?.get(userId) ?? ""))
      return [{
        to: person.email,
        replyTo: captain?.email,
        ...renderWelcomeToTeam({
          recipient: person,
          boat: { id: boat.id, name: boat.name?.trim() || "Hajó" },
          captain: { name: captain?.name ?? null, email: captain?.email ?? null, phone: captain?.phone ?? null },
          events: unanswered.slice(0, WELCOME_EVENTS),
        }),
      }]
    })
    return (await sendMails(mails)).filter(Boolean).length
  } catch (error) {
    console.error("Az új csapattag levele nem ment el:", error)
    return 0
  }
}

// Levél a kapitánynak a várakozó kérésekről. A force a napi futásé: az a szünetben érkezett kéréseket is elküldi.
export async function notifyCaptainOfRequests(adminClient: SupabaseClient, boat: BoatRow, force = false): Promise<boolean> {
  try {
    const { data, error } = await adminClient
      .from("boat_join_requests")
      .select("id, user_id, captain_notified_at")
      .eq("boat_id", boat.id)
      .eq("status", "pending")
      .order("created_at")
    if (error) throw error
    const pending = data ?? []
    const fresh = pending.filter((row) => !row.captain_notified_at)
    const lastLetter = Math.max(0, ...pending.map((row) => (row.captain_notified_at ? new Date(row.captain_notified_at).getTime() : 0)))
    if (fresh.length === 0 || (!force && Date.now() - lastLetter < CAPTAIN_PAUSE_MS)) return false

    const people = await loadPeople(adminClient, [boat.user_id, ...fresh.map((row) => String(row.user_id))])
    const captain = people.get(boat.user_id)
    if (!captain) return false
    const names = fresh.map((row) => people.get(String(row.user_id))?.name ?? "Egy vitorlázó")
    const [sent] = await sendMails([{ to: captain.email, ...renderJoinRequests({ captain, boatName: boat.name?.trim() || "Hajó", names }) }])
    if (!sent) return false

    const { error: markError } = await adminClient
      .from("boat_join_requests")
      .update({ captain_notified_at: new Date().toISOString() })
      .in("id", fresh.map((row) => row.id))
    if (markError) console.error("A kapitány értesítésének jelölési hibája:", markError)
    return true
  } catch (error) {
    console.error("A csatlakozási kérés levele nem ment el:", error)
    return false
  }
}

export type UrgentResult = { urgent: boolean; sent: number; limited: boolean }

// A kapitány most mentett változásai közül a közeli eseményekről azonnal levél megy a csapatnak.
export async function sendUrgentLetters(adminClient: SupabaseClient, boatId: string, captainId: string): Promise<UrgentResult> {
  const { data, error } = await adminClient
    .from("event_updates")
    .select(UPDATE_COLUMNS)
    .eq("boat_id", boatId)
    .is("urgent_sent_at", null)
    .gte("created_at", new Date(Date.now() - URGENT_WINDOW_MS).toISOString())
    .order("id")
  if (error) throw error

  const todayKey = budapestDateKey()
  const rows = await loadUpcomingEvents(adminClient, todayKey, [boatId])
  const { events, teams, answers } = await loadTeams(adminClient, rows, [boatId], { withDeleted: true })
  const team = teams.find((row) => row.boatId === boatId)
  const eventById = new Map<string, MailEvent>(events.map((event) => [event.id, event]))
  const updates = (data ?? []).map((row) => toEventUpdate(row as unknown as Parameters<typeof toEventUpdate>[0]))
  const due = updates.filter((update) => isUrgent(update, eventById.get(update.eventId) ?? null, todayKey))
  if (!team || due.length === 0) return { urgent: false, sent: 0, limited: false }

  // Egyszerre csak egy hívás küldheti el: amelyik előbb jelöli meg a sorokat.
  const { data: claimed, error: claimError } = await adminClient
    .from("event_updates")
    .update({ urgent_sent_at: new Date().toISOString() })
    .in("id", due.map((update) => update.id))
    .is("urgent_sent_at", null)
    .select("id")
  if (claimError) throw claimError
  const claimedIds = new Set((claimed ?? []).map((row) => Number(row.id)))
  const release = async (ids: number[]) => {
    const { error: releaseError } = await adminClient.from("event_updates").update({ urgent_sent_at: null }).in("id", ids)
    if (releaseError) console.error("Sürgős levél jelölésének visszavonási hibája:", releaseError)
  }

  // Ugyanazt az eseményt ért több mentésből egy levél lesz, a legelső állapothoz képest.
  const byEvent = new Map<string, (typeof due)[number]>()
  for (const update of due) {
    if (!claimedIds.has(update.id)) continue
    const earlier = byEvent.get(update.eventId)
    if (!earlier) byEvent.set(update.eventId, update)
    else if (update.kind === "cancelled") {
      // Most vették fel és már törölték is: csak annak szólunk, aki közben jelezte, hogy megy.
      byEvent.set(update.eventId, earlier.kind === "new" ? { ...update, affectedIds: update.goingIds } : update)
    }
  }
  if (byEvent.size === 0) return { urgent: true, sent: 0, limited: false }

  const letters = Array.from(byEvent.values()).map((update) => ({ update, current: eventById.get(update.eventId) ?? null }))
  const userIds = new Set([captainId, ...team.members.map((member) => member.userId)])
  for (const { update } of letters) for (const userId of [...update.affectedIds, ...(answers.get(update.eventId)?.keys() ?? [])]) userIds.add(userId)
  const [preferences, people] = await Promise.all([loadPreferences(adminClient, userIds), loadPeople(adminClient, userIds)])
  const captain = people.get(captainId)
  const memberIds = new Set(team.members.map((member) => member.userId))

  const mails = letters
    .flatMap(({ update, current }) => buildUrgentMails({ update, current, team, answers, preferences }))
    .flatMap(({ userId, item }) => {
      const person = people.get(userId)
      // A tag a levélre válaszolva is a kapitányt éri el. A vendég nem feltétlenül kapta meg az elérhetőségét.
      const replyTo = memberIds.has(userId) ? captain?.email : undefined
      return person ? [{ to: person.email, replyTo, ...renderUrgent(person, captain?.name ?? null, item, todayKey) }] : []
    })
  if (mails.length === 0) return { urgent: true, sent: 0, limited: false }
  if (!(await claimEmailQuota(adminClient, captainId, "event-urgent", mails.length))) {
    await release(Array.from(claimedIds))
    return { urgent: true, sent: 0, limited: true }
  }

  const sent = (await sendMails(mails)).filter(Boolean).length
  // Ha egy sem ment el, az esti összefoglaló viszi.
  if (sent === 0) await release(Array.from(claimedIds))
  return { urgent: true, sent, limited: false }
}

// A sürgős levél párja a telefonos appba: a kapitány most mentett, 3 napon belüli változásairól. A levéltől függetlenül
// fut (a levélkeret és a levélbeállítás nem köti), eseményenként a legutóbbi mentésről szól; ugyanarról a mentésről
// csak egyszer (lib/push.ts). Visszaadja, hány embernek ment ki. Hibát nem dob.
export async function sendUrgentPushes(adminClient: SupabaseClient, boatId: string, captainId: string): Promise<number> {
  try {
    const { data, error } = await adminClient
      .from("event_updates")
      .select(UPDATE_COLUMNS)
      .eq("boat_id", boatId)
      .gte("created_at", new Date(Date.now() - URGENT_WINDOW_MS).toISOString())
      .order("id")
    if (error) throw error
    const updates = (data ?? []).map((row) => toEventUpdate(row as unknown as Parameters<typeof toEventUpdate>[0]))
    if (updates.length === 0) return 0

    const todayKey = budapestDateKey()
    const rows = await loadUpcomingEvents(adminClient, todayKey, [boatId])
    const { events, teams, answers } = await loadTeams(adminClient, rows, [boatId], { withDeleted: true })
    const team = teams.find((row) => row.boatId === boatId)
    if (!team) return 0
    const eventById = new Map<string, MailEvent>(events.map((event) => [event.id, event]))

    const latest = new Map<string, (typeof updates)[number]>()
    for (const update of updates) latest.set(update.eventId, update)
    const people = await loadPeople(adminClient, [captainId])
    const captainName = people.get(captainId)?.name ?? null

    const items = Array.from(latest.values()).flatMap((update) => {
      const current = eventById.get(update.eventId) ?? null
      if (!isUrgent(update, current, todayKey)) return []
      // Most vették fel és már törölték is: csak annak szólunk, aki közben jelezte, hogy megy.
      const addedNow = updates.some((row) => row.eventId === update.eventId && row.kind === "new")
      const effective = update.kind === "cancelled" && addedNow ? { ...update, affectedIds: update.goingIds } : update
      return buildUrgentMails({ update: effective, current, team, answers, preferences: new Map() })
        .map(({ userId, item }) => urgentPush(userId, update.id, item, captainName, todayKey))
    })
    return await sendPushes(adminClient, items)
  } catch (error) {
    console.error("A sürgős push-értesítés nem ment el:", error)
    return 0
  }
}
