// A böngészőben történt hiba elküldése a saját naplónkba (/api/errors). Oldalbetöltésenként legfeljebb öt
// különböző hiba megy el, és a fejlesztői változat nem küld semmit.

const MAX_PER_PAGE = 5
// Ami nem a mi hibánk: böngészőbővítmény, megszakadt kapcsolat, ártalmatlan böngészőüzenet.
const IGNORED = /extension:\/\/|ResizeObserver loop|Failed to fetch|Load failed|NetworkError|network error|AbortError|aborted|Script error/i

const reported = new Set<string>()

export function reportBrowserError(message: string, detail?: string | null) {
  if (process.env.NODE_ENV !== "production" || typeof window === "undefined") return
  const key = message.trim().slice(0, 300)
  if (!key || reported.has(key) || reported.size >= MAX_PER_PAGE || IGNORED.test(`${key} ${detail ?? ""}`)) return
  reported.add(key)
  void fetch("/api/errors", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: key, detail: detail?.slice(0, 2000), path: window.location.pathname }),
  }).catch(() => {
    // Ha ez sem megy el, nincs mit tenni vele.
  })
}
