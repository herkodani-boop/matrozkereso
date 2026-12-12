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

const words = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

// A hajó beírt típusa és a versenykiírás egyik osztálya ugyanaz-e. Az írásmód nem számít („j 70” = „J70”), és az egyik
// végén lehet plusz szó („X-35” = „X-35 Hungary”), de plusz szám nem („Bavaria” ≠ „Bavaria 32”, „Bavaria 32” ≠
// „Bavaria 320”), és szó közepén sem ér véget („Dragon” ≠ „Dragonfly”).
export function isSameBoatClass(boatType: string, raceClass: string) {
  const own = compact(boatType)
  if (own.length < 2) return false
  if (own === compact(raceClass)) return true
  const [shorter, longer] = [words(boatType), words(raceClass)].sort((first, second) => first.length - second.length)
  return (
    shorter.length > 0 &&
    shorter.length < longer.length &&
    shorter.every((word, index) => word === longer[index]) &&
    longer.slice(shorter.length).every((word) => /^\p{L}+$/u.test(word))
  )
}

const ROMAN_ORDER: Record<string, number> = { "I.": 1, "II.": 2, "III.": 3, "IV.": 4, "V.": 5 }

// A kiírás Yardstick-csoportjai rövid alakban, sorrendben: „Yardstick I. csoport” → „I.”, „Yardstick Open csoport” →
// „Open”. Az alcsoportok (I/1, I/2) a főcsoportjukhoz számítanak. Csoport nélküli „Yardstick” osztálynál üres szöveg.
export function yardstickGroups(boatClasses: readonly string[]) {
  const groups = new Set<string>()
  for (const name of boatClasses) {
    const match = /^yardstick(?:\s+(.+?))?(?:\s+csoport)?$/i.exec(name.replace(/\s+/g, " ").trim())
    if (!match) continue
    const group = match[1] ?? ""
    const main = /^([IVX]+)(?:\.|\/\d+)$/i.exec(group)
    groups.add(main ? `${main[1].toUpperCase()}.` : group)
  }
  const order = (group: string) => ROMAN_ORDER[group] ?? (group ? 100 : 101)
  return Array.from(groups).sort((first, second) => order(first) - order(second) || first.localeCompare(second, "hu"))
}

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
