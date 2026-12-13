// A hibanapló egy sora: a személyes adatok kitakarása és a hosszak levágása. Külön fájlban van, hogy a Claude-hívások
// (lib/claude-error.ts) is használhassák anélkül, hogy az esti jelentés kódjával körbe érnének.

export type ErrorEntry = { source: "server" | "browser"; message: string; detail?: string | null; pagePath?: string | null }

const MAX_MESSAGE = 300
const MAX_DETAIL = 2000

export function maskPersonalData(text: string) {
  return text
    .replace(/[^\s@"'<>(),;:=]+@[^\s@"'<>(),;:]+\.[a-z]{2,}/gi, "[e-mail]")
    .replace(/(?:\+|\b00)\d[\d\s()/-]{7,}\d/g, "[telefon]")
    .replace(/\beyJ[\w-]{10,}(?:\.[\w-]+)*/g, "[token]")
    // A levelekben lévő személyes linkek.
    .replace(/\/(valasz|levelek|csatlakozas|jelentkezes)\/[\w-]+/g, "/$1/…")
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
