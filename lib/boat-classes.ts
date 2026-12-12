import { isSmallBoatClass, type RaceCalendarEntry } from "@/lib/race-calendar"

// Hajótípus-javaslatok a hajó felvételéhez, a szövetségi versenynaptár hajóosztályaiból. Kimarad, ami nem hajótípus
// (a Yardstick- és ORC-csoportok, az összevont cirkáló, a törölt jelölés), és a kishajós osztályok, mert azokra nem
// keresnek legénységet.
const NOT_A_BOAT_TYPE = [/^yardstick\b/, /^orc\b/, /^összevont\b/, /^törölve$/]

// A gyakoribb osztály kerül előre (ahány versenyen indul); ugyanannak az osztálynak a kis- és nagybetűs írásmódjai közül
// a gyakoribb marad.
export function collectBoatClasses(races: readonly Pick<RaceCalendarEntry, "boatClasses">[]) {
  const spellingsByKey = new Map<string, Map<string, number>>()
  for (const race of races) {
    for (const raw of new Set(race.boatClasses)) {
      const name = raw.replace(/\s+/g, " ").trim()
      const key = name.toLocaleLowerCase("hu")
      if (!name || NOT_A_BOAT_TYPE.some((pattern) => pattern.test(key)) || isSmallBoatClass(name)) continue
      const spellings = spellingsByKey.get(key) ?? new Map<string, number>()
      spellings.set(name, (spellings.get(name) ?? 0) + 1)
      spellingsByKey.set(key, spellings)
    }
  }
  return Array.from(spellingsByKey.values(), (spellings) => {
    const [name] = Array.from(spellings).sort((first, second) => second[1] - first[1])[0]
    return { name, races: Array.from(spellings.values()).reduce((sum, count) => sum + count, 0) }
  })
    .sort((first, second) => second.races - first.races || first.name.localeCompare(second.name, "hu"))
    .map((entry) => entry.name)
}

// Ékezet, kis- és nagybetű nélkül hasonlítunk, a szóközt és a kötőjelet sem nézzük: a „70es”, a „j 24” és az
// „europa” is talál.
function fold(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("hu")
}
const compact = (text: string) => fold(text).replace(/[^\p{L}\p{N}]/gu, "")

// Előre az kerül, aminek az eleje egyezik („7” → „70-es cirkáló”), utána aminek valamelyik szava így kezdődik
// („cirk” → „70-es cirkáló”), végül amiben bárhol benne van. Ha pontosan egy osztályt írt be, nincs mit felajánlani.
export function suggestBoatClasses(classes: readonly string[], query: string, limit = 6) {
  const needle = compact(query)
  if (!needle) return []
  return classes
    .flatMap((name, order) => {
      if (name === query.trim()) return []
      const whole = compact(name)
      const rank = whole.startsWith(needle)
        ? 0
        : fold(name).split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(needle))
          ? 1
          : whole.includes(needle)
            ? 2
            : -1
      return rank < 0 ? [] : [{ name, rank, order }]
    })
    .sort((first, second) => first.rank - second.rank || first.order - second.order)
    .slice(0, limit)
    .map((entry) => entry.name)
}
