import { useSyncExternalStore } from "react"

// A bejelentkezett kezdőlap változatai (components/home-content.tsx; a hajó nélküli matróz kezdőlapja két alakú: új, még
// csapat és jelentkezés nélküli, vagy aktív). A böngésző megjegyzi, melyiket látta utoljára,
// hogy a betöltési váz már az első rajzoláskor a megfelelő alakot vegye fel, és ne váltson át a tartalomra érkezve.
export type HomeKind = "captain" | "crew" | "newcomer"

const KEY = "matrozkereso:home-kind"
const DEFAULT_KIND: HomeKind = "captain"

function readKind(): HomeKind {
  try {
    const stored = window.localStorage.getItem(KEY)
    return stored === "crew" || stored === "captain" || stored === "newcomer" ? stored : DEFAULT_KIND
  } catch {
    return DEFAULT_KIND
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  return () => window.removeEventListener("storage", onChange)
}

// A szerver és a hidratálás az alapértelmezést látja; a böngésző az első rajzolás után vált a megjegyzettre
// (a váz ekkor még nem látszik, mert 300 ms-ig késleltetett).
export function useHomeKind(): HomeKind {
  return useSyncExternalStore(subscribe, readKind, () => DEFAULT_KIND)
}

export function rememberHomeKind(kind: HomeKind) {
  try {
    window.localStorage.setItem(KEY, kind)
  } catch {
    // Privát módban vagy tiltott tárolónál nincs mit tenni: a váz az alapértelmezett alakot kapja.
  }
}
