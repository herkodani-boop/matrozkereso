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

// A listáról nyitott hirdetés. A hirdetés oldala ezt a saját előzménybejegyzésébe is beírja, így frissítés és előre-hátra
// lépés után is tudja, hogy a böngészőben közvetlenül előtte a lista van. A vissza link és a Szabad helyek menüpont
// ilyenkor oda lép vissza, és a lista ugyanott, ugyanazokkal a szűrőkkel folytatódik.
const FROM_BROWSE = "matrozkeresoFromBrowse"
// Ha a koppintás után nem a hirdetés nyílt meg (közben máshova ment), a jelölés ennyi idő után már nem számít.
const OPENING_MS = 60_000

let opening: { path: string; at: number } | null = null
// A legutóbb megnyitott hirdetés a visszalépéshez: a lista ezt a sort emeli ki. Más, mint az opening, mert azt a hirdetés
// oldala betöltéskor elhasználja.
const RETURN_MS = 30 * 60_000
let lastOpened: { path: string; at: number } | null = null

export function noteOpenedFromBrowse(path: string) {
  opening = { path, at: Date.now() }
  lastOpened = { path, at: Date.now() }
}

// A lista betöltéskor kéri: melyik hirdetésről léptünk vissza. Egyszer ad választ, utána nincs kiemelés.
export function takeOpenedFromBrowse(): string | null {
  const found = lastOpened && Date.now() - lastOpened.at < RETURN_MS ? lastOpened.path : null
  lastOpened = null
  return found
}

// A hirdetés oldala hívja betöltéskor, a saját címével.
export function markIfOpenedFromBrowse(path: string) {
  const fromBrowse = opening !== null && opening.path === path && Date.now() - opening.at < OPENING_MS
  opening = null
  if (fromBrowse) window.history.replaceState({ ...window.history.state, [FROM_BROWSE]: true }, "")
}

type PlainClick = Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "preventDefault">

// Sima kattintásra, ha a hirdetés a listáról nyílt, a link helyett a böngésző előzményeiben lép vissza. Új lapon nyitásnál
// (Ctrl, Cmd, középső gomb) és máshonnan érkezett nézőnél a link a lista elejére visz, ahogy eddig.
export function stepBackToBrowse(event: PlainClick, back: () => void) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (window.history.state?.[FROM_BROWSE] !== true) return
  event.preventDefault()
  back()
}
