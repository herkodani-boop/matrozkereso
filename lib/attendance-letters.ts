import { after } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { claimEmailQuota } from "@/lib/email-quota"
import { budapestDateKey } from "@/lib/event-format"
import { sendMails } from "@/lib/mailer"
import {
  countAnswers,
  DEFAULT_PREFERENCES,
  findAttendanceNews,
  isSoon,
  type AnswersByEvent,
  type AttendanceItem,
  type AttendanceNews,
  type MailEvent,
  type MailTeam,
  type Withdrawal,
} from "@/lib/team-digest"
import { renderAttendance } from "@/lib/team-mail"
import { loadPeople, loadPreferences, loadTeams, loadUpcomingEvents, selectByIds } from "@/lib/team-mail-data"

// Levél a kapitánynak, ha valaki lemondja a részvételt, vagy a lemondása után mégis jön. Hogy a kapitány miről tud
// már, azt az event_withdrawals tábla őrzi (event-withdrawals-migration.sql). 3 napon belüli eseménynél a levél
// azonnal megy, a többit, és ami valamiért nem ment el, az esti összefoglaló viszi (lib/daily-job.ts).

// Ennyit várunk vele: a véletlen koppintást a tag közben visszavonhatja.
const UNDO_MS = 30_000
// Ennyi azonnali levél mehet egy kapitánynak egy nap, hogy az ide-oda váltogatás ne fogyassza el a levélkeretet.
const LETTERS_PER_DAY = 10
const DAY_MS = 86_400_000

type Loaded = { events: MailEvent[]; teams: MailTeam[]; answers: AnswersByEvent }

async function loadNews(adminClient: SupabaseClient, { events, answers }: Pick<Loaded, "events" | "answers">) {
  const rows = await selectByIds<{ id: number; event_id: string; user_id: string; captain_knows: boolean }>(events.map((event) => event.id), (chunk, from, to) =>
    adminClient.from("event_withdrawals").select("id, event_id, user_id, captain_knows").in("event_id", chunk).order("id").range(from, to))
  return findAttendanceNews(rows.map((row) => ({ id: row.id, eventId: row.event_id, userId: row.user_id, captainKnows: row.captain_knows })), events, answers)
}

// Nevek, elérhetőségek és létszám a levélhez, a news sorrendjében.
async function describe(adminClient: SupabaseClient, news: AttendanceNews[], { teams, answers }: Pick<Loaded, "teams" | "answers">): Promise<AttendanceItem[]> {
  const [people, formerMembers] = await Promise.all([
    loadPeople(adminClient, news.flatMap(({ out, back }) => [...out, ...back].map((row) => row.userId))),
    selectByIds<{ boat_id: string; user_id: string | null }>(news.map(({ event }) => event.boatId), (chunk, from, to) =>
      adminClient.from("boat_team_members").select("boat_id, user_id").in("boat_id", chunk).eq("status", "removed").order("id").range(from, to)),
  ])
  const left = new Set(formerMembers.map((row) => `${row.boat_id}:${row.user_id}`))
  return news.flatMap(({ event, out, back }) => {
    const team = teams.find((row) => row.boatId === event.boatId)
    if (!team) return []
    const person = ({ userId }: Withdrawal) => {
      // A közben törölt fióknak már nincs neve.
      const profile = people.get(userId)
      return { name: profile?.name ?? "Egy csapattag", phone: profile?.phone ?? null, email: profile?.email ?? null, left: left.has(`${event.boatId}:${userId}`) }
    }
    return [{ event, out: out.map(person), back: back.map(person), ...countAnswers(event, team, answers) }]
  })
}

// Átállítja, mit tud a kapitány, és visszaadja, amit most ez a hívás állított át: ha két küldés összeér, így nem
// megy két levél ugyanarról. undo: a levél nem ment el, vissza az előző állapotba.
async function setKnown(adminClient: SupabaseClient, news: AttendanceNews[], undo = false): Promise<AttendanceNews[]> {
  const mark = async (rows: Withdrawal[], knows: boolean) => {
    if (rows.length === 0) return new Set<number>()
    const { data, error } = await adminClient
      .from("event_withdrawals")
      .update({ captain_knows: knows })
      .in("id", rows.map((row) => row.id))
      .eq("captain_knows", !knows)
      .select("id")
    if (error) throw error
    return new Set((data ?? []).map((row) => Number(row.id)))
  }
  const out = await mark(news.flatMap((item) => item.out), !undo)
  const back = await mark(news.flatMap((item) => item.back), undo)
  return news
    .map((item) => ({ ...item, out: item.out.filter((row) => out.has(row.id)), back: item.back.filter((row) => back.has(row.id)) }))
    .filter((item) => item.out.length + item.back.length > 0)
}

async function hasRoomToday(adminClient: SupabaseClient, captainId: string) {
  const { count, error } = await adminClient
    .from("email_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", captainId)
    .eq("kind", "captain-news")
    .gte("created_at", new Date(Date.now() - DAY_MS).toISOString())
  if (error) throw error
  return (count ?? 0) < LETTERS_PER_DAY && (await claimEmailQuota(adminClient, captainId, "captain-news"))
}

// Azonnali levél a hajó kapitányának a 3 napon belüli eseményeiről, ha van miről. Hibát nem dob.
export async function sendAttendanceLetter(adminClient: SupabaseClient, boatId: string): Promise<boolean> {
  try {
    const todayKey = budapestDateKey()
    const loaded = await loadTeams(adminClient, await loadUpcomingEvents(adminClient, todayKey, [boatId]))
    const team = loaded.teams.find((row) => row.boatId === boatId)
    if (!team) return false
    const news = await loadNews(adminClient, { ...loaded, events: loaded.events.filter((event) => isSoon(event, todayKey)) })
    if (news.length === 0) return false

    const [preferences, captains] = await Promise.all([loadPreferences(adminClient, [team.captainId]), loadPeople(adminClient, [team.captainId])])
    const captain = captains.get(team.captainId)
    if (!captain || !(preferences.get(team.captainId) ?? DEFAULT_PREFERENCES).urgent || !(await hasRoomToday(adminClient, team.captainId))) return false

    const claimed = await setKnown(adminClient, news)
    if (claimed.length === 0) return false
    const items = await describe(adminClient, claimed, loaded)
    const people = items.flatMap((item) => [...item.out, ...item.back])
    const addresses = new Set(people.map((person) => person.email))
    // Ha egyetlen emberről szól, a kapitány a levélre válaszolva őt éri el.
    const replyTo = addresses.size === 1 ? (people[0].email ?? undefined) : undefined
    const [sent] = await sendMails([{ to: captain.email, replyTo, ...renderAttendance(captain, items, todayKey) }])
    if (!sent) await setKnown(adminClient, claimed, true)
    return sent
  } catch (error) {
    console.error("A lemondásról szóló levél nem ment el:", error)
    return false
  }
}

// A válasz mentése után hívandó: a levél a válasz visszaküldése után, külön indul.
export function scheduleAttendanceLetter(adminClient: SupabaseClient, boatId: string) {
  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, UNDO_MS))
    await sendAttendanceLetter(adminClient, boatId)
  })
}

// Honnan tudja meg a kapitány a lemondást: azonnali levélből, az esti levélből, vagy csak az oldalon látja.
export type CaptainTold = "urgent" | "digest" | "site"

export async function howCaptainLearns(adminClient: SupabaseClient, captainId: string, soon: boolean): Promise<CaptainTold> {
  try {
    const wanted = (await loadPreferences(adminClient, [captainId])).get(captainId) ?? DEFAULT_PREFERENCES
    if (soon && wanted.urgent) return "urgent"
    return wanted.daily ? "digest" : "site"
  } catch (error) {
    console.error("A kapitány levélbeállításának lekérdezési hibája:", error)
    return "site"
  }
}

// A jelentkező lemondásáról külön levél megy (app/api/applications/withdraw); utána itt is jelöljük, hogy tud róla.
export async function markWithdrawalKnown(adminClient: SupabaseClient, eventId: string, userId: string) {
  const { error } = await adminClient.from("event_withdrawals").update({ captain_knows: true }).eq("event_id", eventId).eq("user_id", userId)
  if (error) console.error("A lemondás jelölési hibája:", error)
}

// ----- Esti összefoglaló -----

export type CaptainDigest = { captainId: string; news: AttendanceNews[]; items: AttendanceItem[] }

// Kapitányonként, amiről még nem tud. A levél este megy: ami ma kezdődött, arról már késő írni.
export async function loadCaptainDigests(adminClient: SupabaseClient, todayKey: string, loaded: Loaded): Promise<CaptainDigest[]> {
  const news = await loadNews(adminClient, { ...loaded, events: loaded.events.filter((event) => event.startDate > todayKey) })
  if (news.length === 0) return []
  const items = await describe(adminClient, news, loaded)
  const digests = new Map<string, CaptainDigest>()
  for (const item of items) {
    const captainId = loaded.teams.find((team) => team.boatId === item.event.boatId)?.captainId
    const source = news.find((entry) => entry.event.id === item.event.id)
    if (!captainId || !source) continue
    const digest = digests.get(captainId) ?? { captainId, news: [], items: [] }
    digest.news.push(source)
    digest.items.push(item)
    digests.set(captainId, digest)
  }
  return Array.from(digests.values())
}

export async function markDigestsTold(adminClient: SupabaseClient, digests: CaptainDigest[]) {
  for (const digest of digests) await setKnown(adminClient, digest.news)
}
