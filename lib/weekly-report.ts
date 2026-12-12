import type { SupabaseClient } from "@supabase/supabase-js"
import { loadAdminStats, type AdminStats, type Ratio } from "@/lib/admin-stats"
import { writeWithClaude } from "@/lib/ai-writer"
import { escapeHtml, getAppBaseUrl } from "@/lib/email-html"
import { getOperatorEmail } from "@/lib/error-log"
import { budapestDateKey } from "@/lib/event-format"
import { sendMails } from "@/lib/mailer"

// Heti jelentés az üzemeltetőnek, hétfő esténként (a napi futás része): a hét számai az előző héthez képest, az admin
// Statisztikák pillanatképe, és ha van ANTHROPIC_API_KEY, Claude rövid értékelése három javaslattal. Claude csak
// összesített számokat kap, személyes adatot nem.

const DAY_MS = 86_400_000

const WEEKLY_KEYS = ["users", "boats", "members", "events", "listings", "applications"] as const
export type WeeklyKey = (typeof WEEKLY_KEYS)[number]
export type WeeklyCounts = Record<WeeklyKey, { thisWeek: number; lastWeek: number }>
export type WeeklyReport = { sent: boolean; ai: boolean; inputTokens?: number; outputTokens?: number }

const LABELS: Record<WeeklyKey, string> = {
  users: "Új regisztráció",
  boats: "Új hajó",
  members: "Csatlakozott csapattag",
  events: "Új esemény",
  listings: "Új hirdetés",
  applications: "Új jelentkezés",
}

// Hétfőn (budapesti idő szerint) megy ki, a lezárult hétről.
export function isWeeklyReportDay(todayKey: string) {
  return new Date(`${todayKey}T12:00:00Z`).getUTCDay() === 1
}

export async function loadWeeklyCounts(adminClient: SupabaseClient, now: Date): Promise<WeeklyCounts> {
  const head = { count: "exact" as const, head: true }
  const at = (daysAgo: number) => new Date(now.getTime() - daysAgo * DAY_MS).toISOString()
  const windows = [[at(7), at(0)], [at(14), at(7)]] as const
  const queries: Record<WeeklyKey, (from: string, to: string) => PromiseLike<{ count: number | null; error: unknown }>> = {
    users: (from, to) => adminClient.from("users").select("id", head).eq("is_deleted", false).gte("created_at", from).lt("created_at", to),
    boats: (from, to) => adminClient.from("boats").select("id", head).eq("is_deleted", false).gte("created_at", from).lt("created_at", to),
    members: (from, to) => adminClient.from("boat_team_members").select("id", head).eq("status", "active").gte("accepted_at", from).lt("accepted_at", to),
    events: (from, to) => adminClient.from("boat_events").select("id", head).eq("is_deleted", false).gte("created_at", from).lt("created_at", to),
    listings: (from, to) => adminClient.from("ads").select("id", head).eq("is_deleted", false).gte("created_at", from).lt("created_at", to),
    applications: (from, to) => adminClient.from("applications").select("id", head).gte("created_at", from).lt("created_at", to),
  }
  const results = await Promise.all(WEEKLY_KEYS.flatMap((key) => windows.map(([from, to]) => queries[key](from, to))))
  const failed = results.find((result) => result.error)
  if (failed) throw failed.error
  return Object.fromEntries(
    WEEKLY_KEYS.map((key, index) => [key, { thisWeek: results[index * 2].count ?? 0, lastWeek: results[index * 2 + 1].count ?? 0 }]),
  ) as WeeklyCounts
}

const ratio = (value: Ratio) => `${value.part} / ${value.whole}`

// A levél számai, sorban; ugyanezt kapja Claude is (személyes adat nélkül).
export function weeklyFacts(stats: AdminStats, counts: WeeklyCounts, now: Date) {
  return {
    "időszak": `${budapestDateKey(new Date(now.getTime() - 7 * DAY_MS))} – ${budapestDateKey(new Date(now.getTime() - DAY_MS))}`,
    "ezen a héten": Object.fromEntries(WEEKLY_KEYS.map((key) => [LABELS[key].toLocaleLowerCase("hu"), counts[key].thisWeek])),
    "előző héten": Object.fromEntries(WEEKLY_KEYS.map((key) => [LABELS[key].toLocaleLowerCase("hu"), counts[key].lastWeek])),
    "összesen": {
      "felhasználó": stats.users.total,
      "kapitány (hajóval)": stats.users.captains,
      "hajó": stats.teams.boats,
      "csapattal rendelkező hajó": stats.teams.withTeam,
      "csapattag": stats.teams.members,
      "nyitott hirdetés": stats.listings.open,
      "függő jelentkezés": stats.applications.pending,
      "várakozó csatlakozási kérés": stats.invites.pendingRequests,
    },
    "arányok": {
      "elfogadott e-mailes meghívó (60 nap)": ratio(stats.invites),
      "eseményre válaszolt csapattag (60 nap)": ratio(stats.answers.answered),
      "időben válaszolt (60 nap)": ratio(stats.answers.onTime),
      "elfogadott jelentkezés (30 nap)": `${stats.applications.accepted30} / ${stats.applications.last30}`,
    },
    "üzemeltetés": {
      "hiba (24 óra)": stats.ops.errors24h,
      "visszajelzés (7 nap)": stats.ops.feedback7d,
      "elbírálatlan bejelentés": stats.reports.pending,
    },
  }
}

const SYSTEM = `A Matrózkereső (matrozkereso.com) heti jelentését írod az oldal üzemeltetőjének. Az oldal balatoni vitorlázóknak szól: a kapitányok csapatot szerveznek és legénységet keresnek, a matrózok szabad helyekre jelentkeznek. Az oldal 2026. december 11-én indult; a vitorlás szezon tavasszal kezdődik, a következő évi versenynaptár már elérhető. Az üzemeltetőnek kevés ideje van.

Magyarul, tegezve, tömören írj, Markdown-jelölés (csillag, kettőskereszt, táblázat) nélkül. Csak a kapott számokból dolgozz, ne találj ki adatot. Ha egy szám túl kicsi ahhoz, hogy következtetést lehessen levonni belőle, mondd ki.`

export function weeklyPrompt(facts: ReturnType<typeof weeklyFacts>) {
  return `A heti számok:
${JSON.stringify(facts, null, 2)}

Írd meg három részben, mindegyik a saját címével kezdődjön, külön sorban:
A hét röviden: 2–3 mondat.
Ami figyelmet kér: legfeljebb 3 pont, csak ha tényleg van ilyen; ha nincs, egy mondat.
Javaslat a jövő hétre: legfeljebb 3 konkrét, kicsi lépés, ami a számok alapján a legtöbbet hozhatja.`
}

export function weeklySubject(counts: WeeklyCounts) {
  return `Matrózkereső heti jelentés: ${counts.users.thisWeek} új regisztráció, ${counts.boats.thisWeek} új hajó, ${counts.listings.thisWeek} új hirdetés`
}

function change(thisWeek: number, lastWeek: number) {
  const difference = thisWeek - lastWeek
  return difference === 0 ? "ugyanannyi, mint előző héten" : `előző héten ${lastWeek}`
}

export function renderWeeklyReport(facts: ReturnType<typeof weeklyFacts>, counts: WeeklyCounts, aiText: string | null) {
  const weekRows = WEEKLY_KEYS.map((key) => ({ title: `${LABELS[key]}: ${counts[key].thisWeek}`, meta: change(counts[key].thisWeek, counts[key].lastWeek) }))
  const groupRows = (group: Record<string, string | number>) => Object.entries(group).map(([label, value]) => ({ title: `${label}: ${value}`, meta: "" }))
  const sections = [
    ...(aiText ? [{ title: "Claude értékelése", color: "#2b7189", rows: [{ title: aiText, meta: "" }] }] : []),
    { title: `A hét számai (${facts["időszak"]})`, color: "#0e3f57", rows: weekRows },
    { title: "Összesen", color: "#525c69", rows: groupRows(facts["összesen"]) },
    { title: "Arányok", color: "#525c69", rows: groupRows(facts["arányok"]) },
    { title: "Üzemeltetés", color: "#8a5a00", rows: groupRows(facts["üzemeltetés"]) },
  ]
  const footer = `Részletek: ${getAppBaseUrl()}/admin`
  return {
    html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;padding:20px;color:#0c192a">${sections
      .map((section) => `<h2 style="margin:20px 0 10px;font-size:18px">${escapeHtml(section.title)}</h2>${section.rows.map((row) => `<p style="margin:0 0 8px;padding:8px 14px;border-left:3px solid ${section.color};background:#f8fafc;white-space:pre-line">${escapeHtml(row.title)}${row.meta ? `<br><span style="font-size:13px;color:#525c69">${escapeHtml(row.meta)}</span>` : ""}</p>`).join("")}`)
      .join("")}<p style="margin-top:24px;font-size:13px;color:#525c69">${escapeHtml(footer)}${aiText ? "<br>Az értékelést Claude írta a fenti számokból; személyes adatot nem kapott." : ""}</p></div>`,
    text: [...sections.flatMap((section) => [section.title, ...section.rows.map((row) => [row.title, row.meta].filter(Boolean).join(" · "))]), footer].join("\n\n"),
  }
}

export async function sendWeeklyReport(adminClient: SupabaseClient, now: Date, deadline?: number): Promise<WeeklyReport> {
  const [stats, counts] = await Promise.all([loadAdminStats(adminClient, now), loadWeeklyCounts(adminClient, now)])
  const facts = weeklyFacts(stats, counts, now)
  const ai = await writeWithClaude({ system: SYSTEM, prompt: weeklyPrompt(facts), deadline })
  const { html, text } = renderWeeklyReport(facts, counts, ai?.text ?? null)
  const [sent] = await sendMails([{ to: getOperatorEmail(), subject: weeklySubject(counts), html, text }])
  return { sent: Boolean(sent), ai: Boolean(ai), ...(ai ? { inputTokens: ai.inputTokens, outputTokens: ai.outputTokens } : {}) }
}
