import type { SupabaseClient } from "@supabase/supabase-js"
import { escapeHtml, getReplyToEmail } from "@/lib/email-html"
import { sendMails } from "@/lib/mailer"

// Saját hibanapló: a szerver és a böngésző hibái az app_errors táblába kerülnek, és a napi futás egy levélben
// összefoglalja az újakat. Személyes adatot nem tárolunk, ezért az e-mail-címet és a telefonszámot kitakarjuk.

export type ErrorEntry = { source: "server" | "browser"; message: string; detail?: string | null; pagePath?: string | null }

const MAX_MESSAGE = 300
const MAX_DETAIL = 2000

export function maskPersonalData(text: string) {
  return text
    .replace(/[^\s@"'<>(),;:=]+@[^\s@"'<>(),;:]+\.[a-z]{2,}/gi, "[e-mail]")
    .replace(/(?:\+|\b00)\d[\d\s()/-]{7,}\d/g, "[telefon]")
    .replace(/\beyJ[\w-]{10,}(?:\.[\w-]+)*/g, "[token]")
    // A levelekben lévő személyes linkek.
    .replace(/\/(valasz|levelek|csatlakozas)\/[\w-]+/g, "/$1/…")
}

export function toErrorRow(entry: ErrorEntry) {
  const clean = (value: string | null | undefined, length: number) => {
    const text = maskPersonalData(value?.trim() ?? "")
    return text ? text.slice(0, length) : null
  }
  return {
    source: entry.source,
    message: clean(entry.message, MAX_MESSAGE) ?? "Ismeretlen hiba",
    detail: clean(entry.detail, MAX_DETAIL),
    // A lekérdezés részében azonosítók lehetnek; a hiba helyéhez az útvonal is elég.
    page_path: clean(entry.pagePath?.split(/[?#]/)[0], 200),
  }
}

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

// Egy levél az üzemeltetőnek, ha az adott időpont óta volt hiba. Visszaadja a hibák számát.
export async function sendErrorReport(adminClient: SupabaseClient, since: string): Promise<number> {
  const { data, error, count } = await adminClient
    .from("app_errors")
    .select("source, message, page_path, created_at", { count: "exact" })
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1000)
  if (error) throw error
  const total = count ?? data.length
  if (total === 0) return 0

  const lines = groupErrors(data as ErrorRow[])
    .slice(0, REPORT_GROUPS)
    .map((group) => ({
      title: `${group.count}× ${group.message}`,
      meta: [group.source === "browser" ? "böngésző" : "szerver", Array.from(group.pages).slice(0, 3).join(", "), `utoljára: ${reportTime.format(new Date(group.lastAt))}`].filter(Boolean).join(" · "),
    }))
  const intro = `Az előző jelentés óta ${total} hiba történt. A részletek az adatbázis app_errors táblájában vannak, 30 napig.`
  await sendMails([{
    to: process.env.ERROR_REPORT_TO?.trim() || getReplyToEmail(),
    subject: `Matrózkereső: ${total} hiba`,
    html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;padding:20px;color:#0c192a"><p>${escapeHtml(intro)}</p>${lines.map((line) => `<p style="margin:0 0 12px;padding:10px 14px;border-left:3px solid #a3211b;background:#f8fafc"><strong>${escapeHtml(line.title)}</strong><br><span style="font-size:13px;color:#525c69">${escapeHtml(line.meta)}</span></p>`).join("")}</div>`,
    text: [intro, ...lines.map((line) => `${line.title}\n${line.meta}`)].join("\n\n"),
  }])
  return total
}
