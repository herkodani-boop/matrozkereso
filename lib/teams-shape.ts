import { useSyncExternalStore } from "react"
import { useHomeKind } from "@/lib/home-kind"

// A Csapataim oldal három alakja (components/crew/teams-page.tsx): nincs csapat (üres kártya), egy csapat (hajókártya,
// események, tagok, naptár) vagy több (fülek, közös lista és naptár). A böngésző megjegyzi, melyiket látta utoljára, hogy
// a betöltési váz már az első rajzoláskor a megfelelő alakot vegye fel, és ne váltson át a tartalomra érkezve.
export type TeamsCount = "none" | "one" | "many"
export type TeamsShape = { count: TeamsCount; own: boolean }

const KEY = "matrozkereso:teams-shape"

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  return () => window.removeEventListener("storage", onChange)
}

export function parseTeamsShape(raw: string | null): TeamsShape | null {
  const match = /^(none|one|many):([01])$/.exec(raw ?? "")
  return match ? { count: match[1] as TeamsCount, own: match[2] === "1" } : null
}

// Amíg nincs megjegyzett alak: egy csapat; a saját csapat (kapitányi) változata, ha a kezdőlapon is kapitányként járt, és
// nincs csapat, ha a kezdőlapon új matrózként járt (annak még se csapata, se jelentkezése).
// A szerver és a hidratálás az alapértelmezést látja; a böngésző az első rajzolás után vált a megjegyzettre (a váz ekkor
// még nem látszik, mert 300 ms-ig késleltetett).
export function useTeamsShape(): TeamsShape {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null)
  const homeKind = useHomeKind()
  return parseTeamsShape(raw) ?? { count: homeKind === "newcomer" ? "none" : "one", own: homeKind === "captain" }
}

export function rememberTeamsShape(shape: TeamsShape) {
  try {
    window.localStorage.setItem(KEY, `${shape.count}:${shape.own ? 1 : 0}`)
  } catch {
    // Privát módban vagy tiltott tárolónál nincs mit tenni: a váz az alapértelmezett alakot kapja.
  }
}
