// A Szabad helyek oldal legutóbbi találatai. Egy hirdetés oldaláról visszalépve így rögtön ott a lista, és a böngésző
// ugyanoda tud görgetni. Csak a lap memóriájában él, újratöltéskor friss adat jön.

const FRESH_MS = 5 * 60_000

let memory: { key: string; value: unknown; at: number } | null = null

export function rememberBrowseResults(key: string, value: unknown) {
  memory = { key, value, at: Date.now() }
}

export function recallBrowseResults<T>(key: string): T | null {
  return memory && memory.key === key && Date.now() - memory.at < FRESH_MS ? (memory.value as T) : null
}

// Jelentkezés vagy visszavonás után a lista jelölései elavulnak.
export function forgetBrowseResults() {
  memory = null
}
