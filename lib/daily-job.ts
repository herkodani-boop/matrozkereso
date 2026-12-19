import { USER_REPORT_RETENTION_DAYS } from "@/lib/user-report"
import { createHmac, timingSafeEqual } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import { firstRow } from "@/lib/api-request"
import { loadCaptainDigests, markDigestsTold, type CaptainDigest } from "@/lib/attendance-letters"
import { saveBackup } from "@/lib/backup"
import { checkFacebookToken } from "@/lib/facebook-page"
import { sendOperatorReport, type OperatorReport } from "@/lib/error-log"
import { budapestDateKey } from "@/lib/event-format"
import { sendListingLetters } from "@/lib/listing-letters"
import { sendMails } from "@/lib/mailer"
import { syncRaceCalendars, type RaceCalendarSync } from "@/lib/race-calendar-store"
import { buildDigests, DEFAULT_PREFERENCES, findReminders, type Digest, type EventUpdate } from "@/lib/team-digest"
import { sendPushes } from "@/lib/push"
import { reminderPush } from "@/lib/push-messages"
import { notifyCaptainOfRequests } from "@/lib/team-letters"
import { isWeeklyReportDay, sendWeeklyReport, type WeeklyReport } from "@/lib/weekly-report"
import { countDraftsAwaitingApproval, draftPendingSupportReplies } from "@/lib/support-agent"
import { countOpenFlags, moderateBacklog } from "@/lib/moderation"
import { runWeeklyMarketing } from "@/lib/marketing-agent"
import { loadPeople, loadPreferences, loadTeams, loadUpcomingEvents, selectAll, toEventUpdate, UPDATE_COLUMNS } from "@/lib/team-mail-data"
import { renderDigest } from "@/lib/team-mail"
import { sendListingAlerts, type AlertResult } from "@/lib/listing-alerts"

// A napi futás (app/api/cron/daily): összefoglaló levél a csapatoknak (a kapitánynak a lemondásokkal), a kapitányok
// értesítése a várakozó kérésekről, a jelentkezők elmaradt levelei, a versenynaptár mentése, mentés, takarítás és jelentés az
// üzemeltetőnek (hibák, visszajelzések, a mai futás gondjai). Egy nap egyszer fut le; a lépések egymástól függetlenek.

const JOB = "daily"
const DAY_MS = 86_400_000
// Ennél régebbi változást akkor sem küldünk ki, ha közben kimaradt pár futás.
const OLDEST_NEWS_MS = 7 * DAY_MS
// A Resend ingyenes csomagja napi 100 levél; a maradék a regisztráció, a meghívók és a sürgős levelek kerete.
const DEFAULT_MAIL_CAP = 80
const KEEP_DAYS = { event_updates: 30, app_errors: 30, email_log: 90, push_log: 90 }

type DigestResult = { ok: true; sent: number; unsent: Record<string, string> }
export type DailyResult = { skipped: "already-ran" } | { digest: DigestResult | { ok: false }; reminders: number; alerts: AlertResult; captains: number; applicants: number; calendar: RaceCalendarSync["counts"] | null; savedRows: number | null; moderation: { checked: number; waiting: number; open: number }; support: { waiting: number; drafted: number; awaiting: number }; marketing: { due: boolean; drafted: number; waiting: number }; report: OperatorReport; weekly: WeeklyReport | null; failedSteps: string[] }

// A Vercel 60 másodperc után leállítja a futást (app/api/cron/daily); az MI-összefoglalók csak ezen belül készülnek.
const TIME_BUDGET_MS = 50_000

// A reggeli ellenőrzés (app/api/health, GitHub Actions) ebből látja, hogy az esti futás lefutott-e: tegnap vagy ma kellett
// lennie egy befejezett futásnak. Ha kimaradt vagy félbeszakadt, az esti jelentés sem ment ki, ezért kell kívülről nézni.
export function dailyJobHealth(run: { run_on: string; finished_at: string | null } | null, now: Date) {
  const yesterdayKey = budapestDateKey(new Date(now.getTime() - DAY_MS))
  const finished = Boolean(run?.finished_at)
  return { ok: Boolean(run && finished && run.run_on >= yesterdayKey), lastRun: run?.run_on ?? null, finished }
}

export async function loadDailyJobHealth(adminClient: SupabaseClient, now = new Date()) {
  const { data, error } = await adminClient.from("job_runs").select("run_on, finished_at").eq("job", JOB).order("started_at", { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  return dailyJobHealth(data as { run_on: string; finished_at: string | null } | null, now)
}

// A mai keretből ennyi levél fér még (az email_log szerint, az elmúlt 24 órában).
export async function mailRoom(adminClient: SupabaseClient, now: Date) {
  const { data: log, error } = await adminClient.from("email_log").select("recipients").gte("created_at", new Date(now.getTime() - DAY_MS).toISOString())
  if (error) throw error
  return Math.max(0, mailCap() - (log ?? []).reduce((sum, row) => sum + Number(row.recipients), 0))
}

function mailCap() {
  const configured = Number(process.env.EMAIL_DAILY_CAP)
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_MAIL_CAP
}

// Kézi indításhoz (scripts/run-daily-job.mjs): aki ismeri a szerver kulcsát, az időponttól függetlenül futtathatja.
export function isManualRun(header: string | null) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!header || !secret) return false
  const expected = createHmac("sha256", secret).update("matrozkereso:napi-futas:1").digest()
  const received = Buffer.from(header, "hex")
  return received.length === expected.length && timingSafeEqual(received, expected)
}

// attendance: ha a címzett kapitány, a saját csapata lemondásai.
type Letter = Digest & { attendance?: CaptainDigest }

// Ha nem fér bele mindenki a napi keretbe, előbb azok kapják, akiknek valami megváltozott.
function priority(digest: Letter) {
  if (digest.attendance || digest.items.some((item) => item.kind === "cancelled" || item.kind === "changed")) return 0
  return digest.items.some((item) => item.kind === "new") ? 1 : 2
}

type PreviousRun = { started_at: string; result: { digest?: { ok?: boolean; unsent?: Record<string, string> } } | null }

async function sendDigests(adminClient: SupabaseClient, now: Date, todayKey: string, runs: PreviousRun[]): Promise<DigestResult> {
  // Az előző sikeres összefoglaló óta történtek kellenek. Akinek akkor nem ment el a levele, annál a korábbi időpont.
  const previous = runs.find((run) => run.result?.digest?.ok)
  const previousUnsent = previous?.result?.digest?.unsent ?? {}
  const oldest = new Date(now.getTime() - OLDEST_NEWS_MS).toISOString()
  const lastRun = previous ? new Date(previous.started_at).toISOString() : new Date(now.getTime() - DAY_MS).toISOString()
  const sinceFor = (userId: string) => {
    const since = previousUnsent[userId] ?? lastRun
    return since > oldest ? since : oldest
  }

  const [eventRows, updateRows, preferences] = await Promise.all([
    loadUpcomingEvents(adminClient, todayKey),
    selectAll((from, to) => adminClient.from("event_updates").select(UPDATE_COLUMNS).gte("created_at", oldest).order("id").range(from, to)),
    loadPreferences(adminClient),
  ])
  const updates: EventUpdate[] = updateRows.map((row) => toEventUpdate(row as unknown as Parameters<typeof toEventUpdate>[0]))
  const { events, teams, answers } = await loadTeams(adminClient, eventRows)
  const letters: Letter[] = buildDigests({ todayKey, events, updates, teams, answers, preferences, sinceFor })
  // A lemondások hibája ne tartsa vissza a csapatok leveleit.
  const attendance = await loadCaptainDigests(adminClient, todayKey, { events, teams, answers }).catch((error: unknown) => {
    console.error("A lemondások betöltési hibája:", error)
    return []
  })
  for (const entry of attendance) {
    if (!(preferences.get(entry.captainId) ?? DEFAULT_PREFERENCES).daily) continue
    const own = letters.find((letter) => letter.userId === entry.captainId)
    if (own) own.attendance = entry
    else letters.push({ userId: entry.captainId, items: [], attendance: entry })
  }
  const people = await loadPeople(adminClient, [...letters.map((letter) => letter.userId), ...teams.map((team) => team.captainId)])
  // Ha a levél egyetlen csapatáról szól, a válasz a kapitányhoz megy; több csapatnál nem tudnánk, melyikhez.
  const replyTo = (digest: Letter) => {
    if (digest.attendance) return undefined
    const boatIds = new Set(digest.items.map((item) => item.event.boatId))
    const team = boatIds.size === 1 ? teams.find((row) => boatIds.has(row.boatId)) : undefined
    return team?.members.some((member) => member.userId === digest.userId) ? people.get(team.captainId)?.email : undefined
  }
  const queue = letters.filter((letter) => people.has(letter.userId)).sort((first, second) => priority(first) - priority(second))

  const room = await mailRoom(adminClient, now)
  const batch = queue.slice(0, room)
  if (batch.length < queue.length) console.error(`Napi levélkeret: ${queue.length - batch.length} összefoglaló holnapra maradt.`)

  const sent = await sendMails(batch.map((letter) => {
    const person = people.get(letter.userId)!
    return { to: person.email, replyTo: replyTo(letter), ...renderDigest(person, letter.items, letter.attendance?.items) }
  }))
  await markDigestsTold(adminClient, batch.flatMap((letter, index) => (sent[index] && letter.attendance ? [letter.attendance] : []))).catch((error: unknown) => {
    console.error("A lemondások jelölési hibája:", error)
  })
  const unsent: Record<string, string> = {}
  queue.forEach((digest, index) => {
    if (!sent[index]) unsent[digest.userId] = sinceFor(digest.userId)
  })
  const sentCount = sent.filter(Boolean).length
  if (sentCount > 0) {
    const { error } = await adminClient.from("email_log").insert({ user_id: null, kind: "team-digest", recipients: sentCount })
    if (error) console.error("Az összefoglaló naplózási hibája:", error)
  }
  return { ok: true, sent: sentCount, unsent }
}

// Push-emlékeztető a telefonos appba a még nem válaszolt csapattagoknak (7 és 2 nappal az esemény előtt). A levéltől
// függetlenül megy: akkor is, ha a napi összefoglalót kikapcsolta, vagy a levélkeretből kimaradt.
async function sendReminderPushes(adminClient: SupabaseClient, todayKey: string) {
  const { events, teams, answers } = await loadTeams(adminClient, await loadUpcomingEvents(adminClient, todayKey))
  return sendPushes(adminClient, findReminders({ todayKey, events, teams, answers }).map(({ userId, event, daysLeft }) => reminderPush(userId, event, daysLeft)))
}

async function notifyCaptains(adminClient: SupabaseClient) {
  type BoatRow = { id: string; name: string | null; user_id: string; is_deleted: boolean }
  const rows = await selectAll<{ boat: BoatRow | BoatRow[] | null }>((from, to) =>
    adminClient.from("boat_join_requests").select("boat:boats(id, name, user_id, is_deleted)").eq("status", "pending").is("captain_notified_at", null).order("id").range(from, to))
  const boats = new Map<string, BoatRow>()
  for (const row of rows) {
    const boat = firstRow(row.boat)
    if (boat && !boat.is_deleted) boats.set(boat.id, boat)
  }
  let notified = 0
  for (const boat of boats.values()) if (await notifyCaptainOfRequests(adminClient, boat, true)) notified += 1
  return notified
}

async function cleanUp(adminClient: SupabaseClient, now: Date) {
  for (const [table, days] of Object.entries(KEEP_DAYS)) {
    const { error } = await adminClient.from(table).delete().lt("created_at", new Date(now.getTime() - days * DAY_MS).toISOString())
    if (error) throw error
  }
  const { error } = await adminClient.from("job_runs").delete().lt("run_on", budapestDateKey(new Date(now.getTime() - 90 * DAY_MS)))
  if (error) throw error
  // Az elbírált felhasználó-bejelentés az elbírálás után egy évig marad (adatkezelési tájékoztató).
  const { error: reportsError } = await adminClient
    .from("user_reports")
    .delete()
    .neq("evaluation_status", "pending")
    .lt("reviewed_at", new Date(now.getTime() - USER_REPORT_RETENTION_DAYS * DAY_MS).toISOString())
  if (reportsError) throw reportsError
}

// weekly: a heti jelentés kézi kérése (scripts/run-daily-job.mjs --heti); egyébként hétfőn megy ki.
export async function runDailyJob(adminClient: SupabaseClient, { now = new Date(), manual = false, weekly }: { now?: Date; manual?: boolean; weekly?: boolean } = {}): Promise<DailyResult> {
  const deadline = Date.now() + TIME_BUDGET_MS
  const todayKey = budapestDateKey(now)
  const run = { job: JOB, run_on: todayKey, started_at: now.toISOString(), finished_at: null, result: null }

  // A foglalás előtt olvassuk: a kézi futás felülírja a mai sort.
  const { data: runs, error: runsError } = await adminClient.from("job_runs").select("started_at, result").eq("job", JOB).order("started_at", { ascending: false }).limit(10)
  if (runsError) throw runsError
  // A napi egyszeri futást az elsődleges kulcs garantálja, akkor is, ha ketten egyszerre hívják.
  const { error: claimError } = manual
    ? await adminClient.from("job_runs").upsert(run, { onConflict: "job,run_on" })
    : await adminClient.from("job_runs").insert(run)
  if (claimError?.code === "23505") return { skipped: "already-ran" }
  if (claimError) throw claimError

  const failedSteps: string[] = []
  const step = async <T>(name: string, work: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await work()
    } catch (error) {
      console.error(`Napi futás, ${name}:`, error)
      failedSteps.push(name)
      return fallback
    }
  }

  const digest = await step<DigestResult | { ok: false }>("összefoglaló levelek", () => sendDigests(adminClient, now, todayKey, (runs ?? []) as PreviousRun[]), { ok: false })
  const reminders = await step("push-emlékeztetők", () => sendReminderPushes(adminClient, todayKey), 0)
  // A szabad hely értesítés a csapatok összefoglalói után jön: ami a keretből kimarad, az másnap megy.
  const alerts = await step<AlertResult>("szabad hely értesítések", async () => sendListingAlerts(adminClient, { now, room: await mailRoom(adminClient, now) }), { due: 0, sent: 0, deferred: 0 })
  const captains = await step("csatlakozási kérések", () => notifyCaptains(adminClient), 0)
  const applicants = await step("jelentkezők levelei", () => sendListingLetters(adminClient), 0)
  const calendar = await step<RaceCalendarSync | null>("versenynaptár", () => syncRaceCalendars(adminClient, Number(todayKey.slice(0, 4)), now), null)
  const savedRows = await step<number | null>("mentés", () => saveBackup(adminClient, todayKey), null)
  await step("takarítás", () => cleanUp(adminClient, now), undefined)
  const facebookWarning = await step<string | null>("Facebook-token", () => checkFacebookToken(), null)
  // A lépések hibái csak a futás után kerülnek a hibanaplóba, ezért a jelentés külön megírja őket.
  const warnings = [
    ...(failedSteps.length > 0 ? [`A mai futásban hibára futott: ${failedSteps.join(", ")}. A részletek a hibanaplóban (app_errors).`] : []),
    ...(calendar?.warnings ?? []),
    ...(facebookWarning ? [facebookWarning] : []),
  ]
  // Az admin Statisztikák oldalának „Esti futás” csempéje is mutassa.
  if (calendar && calendar.warnings.length > 0) failedSteps.push("versenynaptár")
  const since = runs?.[0]?.started_at ?? new Date(now.getTime() - DAY_MS).toISOString()
  // Moderálás: amit a mentéskor kért ellenőrzés nem nézett meg (például mert még nem volt kulcs). Az idő egy részét
  // meghagyja az ügyfélszolgálatnak és a jelentésnek.
  const moderation = await step(
    "moderálás",
    async () => ({ ...(await moderateBacklog(adminClient, { deadline: deadline - 20_000, now })), open: await countOpenFlags(adminClient) }),
    { checked: 0, waiting: 0, open: 0 },
  )
  // Marketing: szerdán (pótlásként vasárnapig) posztvázlatok a Facebook-oldalra; a jelentés megírja, hány vár.
  const marketing = await step("marketing", () => runWeeklyMarketing(adminClient, { deadline, now }), { due: false, drafted: 0, waiting: 0 })
  // Ügyfélszolgálat: ha a beküldéskor nem készült vázlat (például nem volt kulcs), itt pótoljuk, amíg az idő engedi; a
  // jelentés megírja, hány válasz vár jóváhagyásra.
  const support = await step(
    "ügyfélszolgálat",
    async () => ({ ...(await draftPendingSupportReplies(adminClient, { deadline, now })), awaiting: await countDraftsAwaitingApproval(adminClient) }),
    { waiting: 0, drafted: 0, awaiting: 0 },
  )
  const report = await step("jelentés", () => sendOperatorReport(adminClient, since, warnings, deadline, support.awaiting, moderation.open, marketing.due ? marketing.waiting : 0), { errors: 0, feedback: 0, reports: 0, warnings: 0 })
  const weeklyReport = (weekly ?? isWeeklyReportDay(todayKey))
    ? await step<WeeklyReport | null>("heti jelentés", async () => (await sendWeeklyReport(adminClient, now, deadline)).report, null)
    : null

  const result = { digest, reminders, alerts, captains, applicants, calendar: calendar?.counts ?? null, savedRows, moderation, support, marketing, report, weekly: weeklyReport, failedSteps }
  const { error: finishError } = await adminClient.from("job_runs").update({ finished_at: new Date().toISOString(), result }).eq("job", JOB).eq("run_on", todayKey)
  if (finishError) console.error("A napi futás lezárási hibája:", finishError)
  return result
}
