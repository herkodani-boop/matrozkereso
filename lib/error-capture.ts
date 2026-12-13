import { after } from "next/server"
import { isClaudeError } from "@/lib/claude-error"
import { describeConsoleError, isRuntimeWarning, toErrorRow, type ErrorEntry } from "@/lib/error-log"

// A szerver hibáinak naplózása: minden console.error bekerül az app_errors táblába is. Az instrumentation.ts
// indítja, csak a Vercelen.

// Egy szerverpéldány óránként legfeljebb ennyit ír, hogy egy ismétlődő hiba ne terhelje az adatbázist.
const HOURLY_LIMIT = 40
const original = console.error
let windowStart = 0
let written = 0

export function recordServerError(entry: Omit<ErrorEntry, "source">) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return
  if (Date.now() - windowStart > 3_600_000) {
    windowStart = Date.now()
    written = 0
  }
  if (written >= HOURLY_LIMIT) return
  written += 1

  const save = async () => {
    try {
      await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/app_errors`, {
        method: "POST",
        headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(toErrorRow({ source: "server", ...entry })),
      })
    } catch (error) {
      // Az eredeti console.error, különben a naplózás hibája újra ide kerülne.
      original("A hiba naplózása nem sikerült:", error)
    }
  }
  try {
    // A válasz után is életben tartja a szervert, amíg a mentés befejeződik.
    after(save)
  } catch {
    void save()
  }
}

export function captureServerErrors() {
  console.error = (...parts: unknown[]) => {
    original(...parts)
    // A kezeletlen hibát a Next.js is kiírja, azt az onRequestError naplózza, az oldal címével együtt.
    if (typeof parts[0] === "string" && parts[0].includes("⨯")) return
    if (isRuntimeWarning(parts)) return
    // A Claude-hibákat a lib/claude-error.ts maga írja be, állandó üzenettel.
    if (typeof parts[0] === "string" && isClaudeError(parts[0])) return
    recordServerError(describeConsoleError(parts))
  }
}
