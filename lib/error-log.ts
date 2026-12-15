import type { SupabaseClient } from "@supabase/supabase-js"
import { escapeHtml, getAppBaseUrl } from "@/lib/email-html"
import { ADMIN_REPORTS_PATH } from "@/lib/listing-report"
import { sendMails } from "@/lib/mailer"
import { redactForAi, writeWithClaude } from "@/lib/ai-writer"
import { claudeWarning, isClaudeError } from "@/lib/claude-error"

// Saját hibanapló: a szerver és a böngésző hibái az app_errors táblába kerülnek, és a napi futás egy levélben
// összefoglalja az újakat, a felhasználók visszajelzéseivel együtt. Személyes adatot nem tárolunk, ezért az e-mail-címet és a telefonszámot kitakarjuk.

export { maskPersonalData, toErrorRow, type ErrorEntry } from "@/lib/error-row"

// A console.error hívás részei egy üzenetté és részletekké.
export function describeConsoleError(parts: unknown[]): { message: string; detail: string | null } {
  const text = (value: unknown): string => {
    if (value instanceof Error) return value.stack ?? value.message
    if (typeof value === "string") return value
    try {
      return JSON.stringify(value) ?? String(value)
    } catch {
      return String(value)
    }
  }
  const short = (value: unknown) => {
    if (value && typeof value === "object" && "message" in value && typeof value.message === "string") return value.message
    return text(value)
  }
  const [first, ...rest] = parts
  return { message: [short(first), ...rest.slice(0, 1).map(short)].join(" ").trim(), detail: parts.map(text).join("\n") }
}

// A Node.js saját figyelmeztetései (ExperimentalWarning, DeprecationWarning…) is a console.error-on jönnek, például
// „(node:7) ExperimentalWarning: …”. Ezeket a Vercel futtatókörnyezete írja ki, nem hibák, ezért nem naplózzuk őket.
export function isRuntimeWarning(parts: unknown[]) {
  return typeof parts[0] === "string" && /^\(node:\d+\) (?:\[[A-Z0-9_]+\] )?\w*Warning: /.test(parts[0])
}

type ErrorRow = { source: string; message: string; page_path: string | null; created_at: string }

export function groupErrors(rows: ErrorRow[]) {
  const groups = new Map<string, { source: string; message: string; count: number; pages: Set<string>; lastAt: string }>()
  for (const row of rows) {
    const key = `${row.source}|${row.message}`
    const group = groups.get(key) ?? { source: row.source, message: row.message, count: 0, pages: new Set<string>(), lastAt: row.created_at }
    group.count += 1
    if (row.page_path) group.pages.add(row.page_path)
    if (row.created_at > group.lastAt) group.lastAt = row.created_at
    groups.set(key, group)
  }
  return Array.from(groups.values()).sort((first, second) => second.count - first.count)
}

const REPORT_GROUPS = 20
const reportTime = new Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" })

const MAX_FEEDBACK = 50
// Az admin oldal Ügyfélszolgálat része (app/admin/page.tsx).
export const SUPPORT_PATH = "/admin?terulet=ugyfelszolgalat"
const MODERATION_PATH = "/admin?terulet=moderalas"
const MARKETING_PATH = "/admin?terulet=marketing"

// Az üzemeltető címe: ide jön a napi jelentés és az új bejelentések levele.
export function getOperatorEmail() {
  return process.env.OPERATOR_REPORT_TO?.trim() || "matrozkereso@gmail.com"
}

export type OperatorReport = { errors: number; feedback: number; reports: number; warnings: number; ai?: boolean }

const TRIAGE_SYSTEM = `A Matrózkereső (matrozkereso.com, Next.js és Supabase) esti üzemeltetői jelentését értelmezed az üzemeltetőnek, akinek kevés ideje van. Magyarul, tegezve, legfeljebb 5 mondatban írj, Markdown-jelölés nélkül. Mondd meg, kell-e most tenned valamit, és ha igen, mit. Ha a hibák ismert zajnak tűnnek (böngészőbővítmény, megszakadt hálózat, robot, régi böngésző), mondd ki. Ne találj ki okot, amit az adatok nem támasztanak alá; ha nem egyértelmű, írd le, mit érdemes megnézni.`

// Claude csak a figyelmeztetéseket és a csoportosított hibaüzeneteket kapja (kitakarva), a visszajelzések szövegét és a
// beküldők címét nem, csak a darabszámukat.
export function triagePrompt(warnings: string[], groups: { count: number; message: string; source: string; pages: string[] }[], feedback: number, pendingReports: number) {
  const lines = [
    `Figyelmeztetések (${warnings.length}):`,
    ...warnings.map((warning) => `- ${redactForAi(warning)}`),
    `Hibák csoportosítva (${groups.length} féle):`,
    ...groups.map((group) => `- ${group.count}× [${group.source === "browser" ? "böngésző" : "szerver"}] ${redactForAi(group.message)}${group.pages.length > 0 ? ` (oldalak: ${group.pages.slice(0, 3).join(", ")})` : ""}`),
    `Új visszajelzés: ${feedback}. Elbírálatlan bejelentés: ${pendingReports}.`,
  ]
  return lines.join("\n")
}

// Egy levél az üzemeltetőnek, ha az adott időpont óta volt hiba vagy visszajelzés, bejelentés vár elbírálásra, vagy a
// napi futásnak figyelmeztetése van (warnings, például a versenynaptár letöltése). Visszaadja a darabszámukat.
// supportDrafts: ennyi ügyfélszolgálati válaszvázlat vár jóváhagyásra (lib/support-agent.ts); moderationOpen: ennyi
// moderálási jelzésről kell dönteni (lib/moderation.ts); marketingDrafts: szerdánként ennyi Facebook-posztvázlat vár
// (lib/marketing-agent.ts). A levélből semmit nem lehet jóváhagyni, csak az admin oldalra visz.
export async function sendOperatorReport(adminClient: SupabaseClient, since: string, warnings: string[] = [], deadline?: number, supportDrafts = 0, moderationOpen = 0, marketingDrafts = 0): Promise<OperatorReport> {
  const [errorsResult, feedbackResult, reportsResult, userReportsResult] = await Promise.all([
    adminClient
      .from("app_errors")
      .select("source, message, page_path, created_at", { count: "exact" })
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000),
    adminClient.from("test_feedback").select("message, page_path, user_email, created_at").gte("created_at", since).order("created_at").limit(MAX_FEEDBACK),
    adminClient.from("ad_reports").select("created_at", { count: "exact" }).eq("evaluation_status", "pending").eq("is_deleted", false).order("created_at").limit(1),
    adminClient.from("user_reports").select("created_at", { count: "exact" }).eq("evaluation_status", "pending").order("created_at").limit(1),
  ])
  if (errorsResult.error ?? feedbackResult.error ?? reportsResult.error ?? userReportsResult.error) throw errorsResult.error ?? feedbackResult.error ?? reportsResult.error ?? userReportsResult.error
  // A Claude-hibák külön figyelmeztetésként jönnek, ezért a hibák között és az értékelésben nem szerepelnek.
  const allRows = (errorsResult.data ?? []) as ErrorRow[]
  const claudeRows = allRows.filter((row) => isClaudeError(row.message))
  const claudeNote = claudeWarning(claudeRows)
  const notices = claudeNote ? [...warnings, claudeNote] : warnings
  const total = Math.max(0, (errorsResult.count ?? 0) - claudeRows.length)
  // Hirdetés- és felhasználó-bejelentések együtt; a legrégebbi a kettő közül.
  const pendingReports = (reportsResult.count ?? 0) + (userReportsResult.count ?? 0)
  const oldestReport = [reportsResult.data?.[0]?.created_at, userReportsResult.data?.[0]?.created_at]
    .filter((value): value is string => typeof value === "string")
    .sort()[0]
  const feedback = (feedbackResult.data ?? []).map((row) => ({
    title: String(row.message),
    meta: [row.user_email ?? "névtelen", row.page_path, reportTime.format(new Date(row.created_at))].filter(Boolean).join(" · "),
  }))
  if (total === 0 && feedback.length === 0 && pendingReports === 0 && notices.length === 0 && supportDrafts === 0 && moderationOpen === 0 && marketingDrafts === 0) return { errors: 0, feedback: 0, reports: 0, warnings: 0 }

  const groups = groupErrors(allRows.filter((row) => !isClaudeError(row.message))).slice(0, REPORT_GROUPS)
  // Rövid értékelés csak hiba vagy figyelmeztetés esetén kell; a visszajelzést és a bejelentést úgyis el kell olvasni.
  // Ha csak a Claude nem érhető el, nincs mit értékeltetni vele.
  const ai = total > 0 || warnings.length > 0
    ? await writeWithClaude({
        system: TRIAGE_SYSTEM,
        prompt: triagePrompt(warnings, groups.map((group) => ({ count: group.count, message: group.message, source: group.source, pages: Array.from(group.pages) })), feedback.length, pendingReports),
        deadline,
      })
    : null
  const lines = groups
    .map((group) => ({
      title: `${group.count}× ${group.message}`,
      meta: [group.source === "browser" ? "böngésző" : "szerver", Array.from(group.pages).slice(0, 3).join(", "), `utoljára: ${reportTime.format(new Date(group.lastAt))}`].filter(Boolean).join(" · "),
    }))
  const reports = oldestReport
    ? [{ title: `A legrégebbi ${reportTime.format(new Date(oldestReport))} óta vár.`, meta: `Elbírálás: ${getAppBaseUrl()}${ADMIN_REPORTS_PATH}` }]
    : []
  const sections = [
    ...(ai ? [{ title: "Röviden (Claude értékelése)", color: "#2b7189", rows: [{ title: ai.text, meta: "" }], note: "Claude a kitakart hibaüzenetekből írta; a visszajelzések szövegét nem kapta meg." }] : []),
    { title: `Figyelmeztetések (${notices.length})`, color: "#8a5a00", rows: notices.map((text) => ({ title: text, meta: "" })), note: "" },
    { title: `Elbírálatlan bejelentések (${pendingReports})`, color: "#8a3f12", rows: reports, note: "" },
    { title: `Moderálás (${moderationOpen})`, color: "#8a3f12", rows: moderationOpen > 0 ? [{ title: `${moderationOpen} gyanús tartalomról kell döntened.`, meta: `Döntés: ${getAppBaseUrl()}${MODERATION_PATH}` }] : [], note: "" },
    { title: `Ügyfélszolgálat (${supportDrafts})`, color: "#2b7189", rows: supportDrafts > 0 ? [{ title: `${supportDrafts} válaszvázlat vár jóváhagyásra.`, meta: `Jóváhagyás: ${getAppBaseUrl()}${SUPPORT_PATH}` }] : [], note: "" },
    { title: `Marketing (${marketingDrafts})`, color: "#2b7189", rows: marketingDrafts > 0 ? [{ title: `${marketingDrafts} posztvázlat vár.`, meta: `Átnézés: ${getAppBaseUrl()}${MARKETING_PATH}` }] : [], note: "" },
    { title: `Visszajelzések (${feedback.length})`, color: "#0e3f57", rows: feedback, note: "" },
    { title: `Hibák (${total})`, color: "#a3211b", rows: lines, note: "A részletek az adatbázis app_errors táblájában vannak, 30 napig." },
  ].filter((section) => section.rows.length > 0)
  await sendMails([{
    to: getOperatorEmail(),
    subject: `Matrózkereső napi jelentés: ${[notices.length > 0 ? `${notices.length} figyelmeztetés` : null, pendingReports > 0 ? `${pendingReports} bejelentés` : null, moderationOpen > 0 ? `${moderationOpen} moderálás` : null, supportDrafts > 0 ? `${supportDrafts} válasz jóváhagyásra` : null, marketingDrafts > 0 ? `${marketingDrafts} posztvázlat` : null, feedback.length > 0 ? `${feedback.length} visszajelzés` : null, total > 0 ? `${total} hiba` : null].filter(Boolean).join(", ")}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;padding:20px;color:#0c192a">${sections
      .map((section) => `<h2 style="margin:20px 0 10px;font-size:18px">${section.title}</h2>${section.rows.map((row) => `<p style="margin:0 0 12px;padding:10px 14px;border-left:3px solid ${section.color};background:#f8fafc;white-space:pre-line"><strong>${escapeHtml(row.title)}</strong>${row.meta ? `<br><span style="font-size:13px;color:#525c69">${escapeHtml(row.meta)}</span>` : ""}</p>`).join("")}${section.note ? `<p style="font-size:13px;color:#525c69">${section.note}</p>` : ""}`)
      .join("")}</div>`,
    text: sections.flatMap((section) => [section.title, ...section.rows.map((row) => [row.title, row.meta].filter(Boolean).join("\n")), section.note]).filter(Boolean).join("\n\n"),
  }])
  return { errors: total, feedback: feedback.length, reports: pendingReports, warnings: notices.length, ai: Boolean(ai) }
}
