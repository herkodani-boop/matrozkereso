import { daysBetween } from "@/lib/event-format"

// Ki miről kapjon levelet a csapatai eseményeiből. Tiszta függvények, hogy tesztelhetők legyenek; az adatokat a
// lib/team-mail-data.ts tölti be, a levelek szövegét a lib/team-mail.ts írja meg.

export type EventSnapshot = {
  title: string
  type: string
  startDate: string
  endDate: string | null
  meetingTime: string | null
  location: string
}

export type MailEvent = EventSnapshot & { id: string; boatId: string; boatName: string }

export type EventUpdate = {
  id: number
  eventId: string
  boatId: string
  boatName: string
  kind: "new" | "changed" | "cancelled"
  // Az esemény a változás előtt; új eseménynél a felvett adatok.
  snapshot: EventSnapshot
  // Csak lemondásnál: kiket érint, és közülük ki jelezte, hogy megy.
  affectedIds: string[]
  goingIds: string[]
  createdAt: string
  urgentSentAt: string | null
}

export type MailTeam = { boatId: string; captainId: string; members: { userId: string; since: string | null }[] }

export type MailPreferences = { daily: boolean; urgent: boolean }

export const DEFAULT_PREFERENCES: MailPreferences = { daily: true, urgent: true }

// esemény → felhasználó → confirmed / declined / pending / unset
export type AnswersByEvent = Map<string, Map<string, string>>

export type MailItem =
  | { kind: "new"; event: MailEvent }
  | { kind: "waiting"; event: MailEvent; daysLeft: number; going: number; crew: number }
  // canAnswer: a hirdetésen át felvett vendég nem csapattag, ő nem a csapat oldalán válaszol.
  | { kind: "changed"; event: MailEvent; before: EventSnapshot; answer: "confirmed" | "open"; canAnswer: boolean }
  | { kind: "cancelled"; event: MailEvent }

export type Digest = { userId: string; items: MailItem[] }

// Ennyi nappal az esemény előtt akkor is megy levél a nem válaszolóknak, ha más újdonság nincs.
const REMINDER_DAYS = [7, 2]
// Ha amúgy is megy levél, ennyi napon belüli, megválaszolatlan eseményt is beleteszünk, legfeljebb ennyit.
const WAITING_WINDOW_DAYS = 45
const WAITING_SHOWN = 3
// Ennyi napon belüli esemény változásáról azonnal szólunk.
export const URGENT_DAYS = 3

export function isUpcoming(event: Pick<EventSnapshot, "startDate" | "endDate">, todayKey: string) {
  return (event.endDate ?? event.startDate) >= todayKey
}

export function isSoon(event: Pick<EventSnapshot, "startDate" | "endDate">, todayKey: string) {
  return isUpcoming(event, todayKey) && daysBetween(todayKey, event.startDate) <= URGENT_DAYS
}

export function hasChanged(before: EventSnapshot, after: EventSnapshot) {
  return (
    before.title !== after.title ||
    before.startDate !== after.startDate ||
    before.endDate !== after.endDate ||
    before.meetingTime !== after.meetingTime ||
    before.location !== after.location
  )
}

function answerOf(answers: AnswersByEvent, eventId: string, userId: string): "confirmed" | "declined" | "open" {
  const status = answers.get(eventId)?.get(userId)
  return status === "confirmed" || status === "declined" ? status : "open"
}

function goingCount(answers: AnswersByEvent, eventId: string) {
  return Array.from(answers.get(eventId)?.values() ?? []).filter((status) => status === "confirmed").length
}

// Melyik bejegyzésről kell most azonnal szólni. A régi és az új időpont is számít: ha a holnapi edzés egy
// héttel később lesz, arról még ma tudni kell.
export function isUrgent(update: EventUpdate, current: MailEvent | null, todayKey: string) {
  if (update.kind === "cancelled") return isSoon(update.snapshot, todayKey)
  if (!current) return false
  return isSoon(current, todayKey) || (update.kind === "changed" && isSoon(update.snapshot, todayKey))
}

export function buildDigests({
  todayKey,
  events,
  updates,
  teams,
  answers,
  preferences,
  sinceFor,
}: {
  todayKey: string
  events: MailEvent[]
  updates: EventUpdate[]
  teams: MailTeam[]
  answers: AnswersByEvent
  preferences: Map<string, MailPreferences>
  // Mióta nem kapott a felhasználó összefoglalót (ISO időpont).
  sinceFor: (userId: string) => string
}): Digest[] {
  // A levél este megy ki: ami ma kezdődött, arról már késő írni. A napközbeni változást a sürgős levél viszi.
  const upcoming = events.filter((event) => event.startDate > todayKey).sort((first, second) => first.startDate.localeCompare(second.startDate))
  const updatesByEvent = new Map<string, EventUpdate[]>()
  for (const update of [...updates].sort((first, second) => first.createdAt.localeCompare(second.createdAt))) {
    updatesByEvent.set(update.eventId, [...(updatesByEvent.get(update.eventId) ?? []), update])
  }
  const teamByBoat = new Map(teams.map((team) => [team.boatId, team]))

  const userIds = new Set<string>()
  for (const team of teams) for (const member of team.members) userIds.add(member.userId)
  for (const event of upcoming) for (const userId of answers.get(event.id)?.keys() ?? []) userIds.add(userId)
  for (const update of updates) for (const userId of update.affectedIds) userIds.add(userId)

  const digests: Digest[] = []
  for (const userId of userIds) {
    const wanted = preferences.get(userId) ?? DEFAULT_PREFERENCES
    if (!wanted.daily) continue
    const userSince = sinceFor(userId)
    // Amiről sürgős levelet kapott, azt este nem ismételjük.
    const isNews = (update: EventUpdate, since: string) => update.createdAt > since && !(update.urgentSentAt && wanted.urgent)

    const news: MailItem[] = []
    const changed: MailItem[] = []
    const waiting: Extract<MailItem, { kind: "waiting" }>[] = []

    for (const event of upcoming) {
      const team = teamByBoat.get(event.boatId)
      if (!team || team.captainId === userId) continue
      const member = team.members.find((row) => row.userId === userId)
      const isGuest = !member && answers.get(event.id)?.has(userId)
      if (!member && !isGuest) continue

      const answer = answerOf(answers, event.id, userId)
      if (answer === "declined") continue
      const since = member?.since && member.since > userSince ? member.since : userSince
      const log = updatesByEvent.get(event.id) ?? []
      const recent = log.filter((update) => isNews(update, since))
      const addedNow = recent.some((update) => update.kind === "new")

      if (member && answer === "open" && addedNow) {
        news.push({ kind: "new", event })
        continue
      }
      const before = recent.find((update) => update.kind === "changed")?.snapshot
      if (before && !addedNow && hasChanged(before, event)) {
        changed.push({ kind: "changed", event, before, answer, canAnswer: Boolean(member) })
        continue
      }
      if (member && answer === "open") {
        waiting.push({
          kind: "waiting",
          event,
          daysLeft: daysBetween(todayKey, event.startDate),
          going: goingCount(answers, event.id),
          crew: team.members.length + 1,
        })
      }
    }

    const cancelled: MailItem[] = updates
      .filter((update) => {
        if (update.kind !== "cancelled" || !update.affectedIds.includes(userId) || update.snapshot.startDate <= todayKey) return false
        if (!isNews(update, userSince)) return false
        // Amit még aznap felvettek és töröltek, az többnyire elírás: csak annak szólunk, aki már jelezte, hogy megy.
        const addedNow = (updatesByEvent.get(update.eventId) ?? []).some((row) => row.kind === "new" && row.createdAt > userSince)
        return !addedNow || update.goingIds.includes(userId)
      })
      .map((update) => ({ kind: "cancelled", event: { ...update.snapshot, id: update.eventId, boatId: update.boatId, boatName: update.boatName } }))

    const reminders = waiting.filter((item) => REMINDER_DAYS.includes(item.daysLeft))
    if (news.length + changed.length + cancelled.length + reminders.length === 0) continue

    const alsoWaiting = waiting.filter((item) => !reminders.includes(item) && item.daysLeft <= WAITING_WINDOW_DAYS).slice(0, Math.max(0, WAITING_SHOWN - reminders.length))
    digests.push({
      userId,
      items: [...cancelled, ...news, ...waiting.filter((item) => reminders.includes(item) || alsoWaiting.includes(item)), ...changed],
    })
  }
  return digests
}

// A push-emlékeztető címzettjei: csapattag, aki még nem válaszolt, és az esemény 7 vagy 2 nap múlva kezdődik (mint a
// napi levél emlékeztetője). A kapitány és a vendég nem kap.
export function findReminders({ todayKey, events, teams, answers }: { todayKey: string; events: MailEvent[]; teams: MailTeam[]; answers: AnswersByEvent }) {
  const teamByBoat = new Map(teams.map((team) => [team.boatId, team]))
  return events.flatMap((event) => {
    const daysLeft = daysBetween(todayKey, event.startDate)
    const team = teamByBoat.get(event.boatId)
    if (!team || !REMINDER_DAYS.includes(daysLeft)) return []
    return team.members
      .filter((member) => member.userId !== team.captainId && answerOf(answers, event.id, member.userId) === "open")
      .map((member) => ({ userId: member.userId, event, daysLeft }))
  })
}

// ----- Lemondások a kapitánynak -----

// Egy sor az event_withdrawals táblából: valaki előbb megy volt, utána lemondta.
export type Withdrawal = { id: number; eventId: string; userId: string; captainKnows: boolean }

export type AttendanceNews = { event: MailEvent; out: Withdrawal[]; back: Withdrawal[] }

export type AttendancePerson = { name: string; phone: string | null; email: string | null; left: boolean }

// Ugyanez a levélhez, nevekkel és létszámmal. left: kilépett a csapatból, ezért nem jön.
export type AttendanceItem = { event: MailEvent; out: AttendancePerson[]; back: AttendancePerson[]; going: number; declined: number; open: number }

// Amiben a kapitány mást tud, mint ami a mostani válasz: ki mondta le, és ki jön mégis a lemondása után. Akinek a
// lemondásáról a kapitány még nem tudott, és közben visszavonta, arról nem szólunk.
export function findAttendanceNews(withdrawals: Withdrawal[], events: MailEvent[], answers: AnswersByEvent): AttendanceNews[] {
  return events.flatMap((event) => {
    const rows = withdrawals.filter((row) => row.eventId === event.id)
    const isGoing = (row: Withdrawal) => answerOf(answers, event.id, row.userId) === "confirmed"
    const out = rows.filter((row) => !row.captainKnows && !isGoing(row))
    const back = rows.filter((row) => row.captainKnows && isGoing(row))
    return out.length + back.length > 0 ? [{ event, out, back }] : []
  })
}

// Hányan jönnek (a vendégekkel együtt), és a csapatból hányan nem jönnek vagy nem válaszoltak még.
export function countAnswers(event: MailEvent, team: MailTeam, answers: AnswersByEvent) {
  const crew = [team.captainId, ...team.members.map((member) => member.userId)].map((userId) => answerOf(answers, event.id, userId))
  return {
    going: goingCount(answers, event.id),
    declined: crew.filter((answer) => answer === "declined").length,
    open: crew.filter((answer) => answer === "open").length,
  }
}

// A sürgős levél címzettjei egy bejegyzéshez, azzal a tartalommal, ami rájuk vonatkozik.
export function buildUrgentMails({
  update,
  current,
  team,
  answers,
  preferences,
}: {
  update: EventUpdate
  // Az esemény mostani állapota; lemondásnál null.
  current: MailEvent | null
  team: MailTeam
  answers: AnswersByEvent
  preferences: Map<string, MailPreferences>
}): { userId: string; item: MailItem }[] {
  const wants = (userId: string) => userId !== team.captainId && (preferences.get(userId) ?? DEFAULT_PREFERENCES).urgent

  if (update.kind === "cancelled") {
    const event: MailEvent = { ...update.snapshot, id: update.eventId, boatId: update.boatId, boatName: update.boatName }
    return update.affectedIds.filter(wants).map((userId) => ({ userId, item: { kind: "cancelled", event } }))
  }
  if (!current) return []

  const memberIds = new Set(team.members.map((member) => member.userId))
  const guestIds = update.kind === "changed" ? Array.from(answers.get(current.id)?.keys() ?? []).filter((userId) => !memberIds.has(userId)) : []
  return [...memberIds, ...guestIds].filter(wants).flatMap((userId): { userId: string; item: MailItem }[] => {
    const answer = answerOf(answers, current.id, userId)
    if (answer === "declined") return []
    if (update.kind === "new") return answer === "open" ? [{ userId, item: { kind: "new", event: current } }] : []
    return hasChanged(update.snapshot, current)
      ? [{ userId, item: { kind: "changed", event: current, before: update.snapshot, answer, canAnswer: memberIds.has(userId) } }]
      : []
  })
}
