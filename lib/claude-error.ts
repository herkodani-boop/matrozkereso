import { toErrorRow } from "@/lib/error-row"

// A Claude API hibái (elfogyott kredit, rossz kulcs, leállás) a hibanaplóba (app_errors) kerülnek egy állandó alakú
// üzenettel, és az esti jelentés egy figyelmeztetésbe gyűjti őket (lib/error-log.ts). A hívó megvárja az írást, hogy az
// ugyanazon futás jelentése is lássa.

export const CLAUDE_ERROR_PREFIX = "Claude API hiba"
const OUT_OF_CREDIT = "elfogyott a keret"
// Egy ismétlődő hiba (például a moderálási hátralék minden tételénél) ennyi ideig nem kerül újra a naplóba.
const THROTTLE_MS = 10 * 60_000
const WRITE_TIMEOUT_MS = 3_000
const lastWritten = new Map<string, number>()

// A hibakód: az API állapotkódja, vagy „időtúllépés” / „hálózat”. Más hiba (például programhiba) nem Claude-hiba: null.
export function claudeErrorCode(error: unknown): string | null {
  const status = typeof error === "object" && error !== null && "status" in error ? error.status : undefined
  if (typeof status === "number") return String(status)
  if (typeof error !== "object" || error === null) return null
  const names = `${"name" in error ? String(error.name) : ""} ${error.constructor?.name ?? ""}`
  if (/Timeout|Abort/i.test(names)) return "időtúllépés"
  if (/Connection/i.test(names)) return "hálózat"
  return null
}

export function isClaudeError(message: string) {
  return message.startsWith(CLAUDE_ERROR_PREFIX)
}

// where: melyik funkció hívta (például „moderálás”). Soha nem dob hibát.
export async function logClaudeError(where: string, error: unknown) {
  const code = claudeErrorCode(error)
  const text = error instanceof Error ? error.message : String(error)
  if (code === null) {
    console.error(`${where} hiba:`, error)
    return
  }
  // A 402 a kifizetetlen számla; a 400-as „credit balance is too low” a régi, ugyanilyen jelzés.
  const outOfCredit = code === "402" || /credit balance/i.test(text)
  const message = `${CLAUDE_ERROR_PREFIX} (${code}): ${where}${outOfCredit ? ` – ${OUT_OF_CREDIT}` : ""}`
  // Az üzenet előtagja miatt a console.error-t figyelő hibanapló (lib/error-capture.ts) ezt kihagyja: itt írjuk be.
  console.error(message, text)

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  // Mint a többi szerverhiba: csak a Vercelen kerül a naplóba (a helyi fejlesztés ne írjon a tesztadatbázisba).
  if (process.env.VERCEL !== "1" || !supabaseUrl || !serviceRoleKey) return
  const key = `${code}|${where}`
  const now = Date.now()
  if (now - (lastWritten.get(key) ?? 0) < THROTTLE_MS) return
  lastWritten.set(key, now)
  try {
    await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/app_errors`, {
      method: "POST",
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(toErrorRow({ source: "server", message, detail: text })),
      signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
    })
  } catch {
    // A naplózás hibája ne akadályozza a hívót.
  }
}

// Az esti jelentés figyelmeztetése a naplóban lévő Claude-hibákból; null, ha aznap nem volt.
export function claudeWarning(rows: { message: string }[]): string | null {
  const codes = new Set<string>()
  let outOfCredit = false
  for (const { message } of rows) {
    const match = /^Claude API hiba \(([^)]+)\)/.exec(message)
    if (!match) continue
    codes.add(match[1])
    if (message.includes(OUT_OF_CREDIT)) outOfCredit = true
  }
  if (codes.size === 0) return null
  const list = Array.from(codes).join(", ")
  return outOfCredit
    ? `Claude nem érhető el (${list}), valószínűleg elfogyott a keret – töltsd fel a Console-ban.`
    : `Claude nem érhető el (${list}). Ha holnap is ismétlődik, nézd meg a Console-ban (kulcs, keret, leállás).`
}
