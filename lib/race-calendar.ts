// Az MVSZ (hunsail.hu) versenynaptárának feldolgozása eseményűrlap-kitöltéshez.
import { canonicalPlaceName } from "@/lib/places"

export type RaceCalendarEntry = {
  id: number
  title: string
  // YYYY-MM-DD, budapesti idő szerint
  startDate: string
  endDate: string
  oneDay: boolean
  location: string
  category: string | null
  host: string | null
  boatClasses: string[]
  homepage: string | null
  detailsUrl: string
}

export const RACE_CALENDAR_SOURCE_URL = "https://hunsail.hu/versenynaptar"

// A naptár szűrőinek címkéi (raceCategory[] értékek).
const CATEGORY_LABELS: Record<number, string> = {
  1: "Magyar bajnokság",
  2: "Magyar flottabajnokság",
  3: "Ranglista verseny",
  4: "Verseny",
  5: "Nemzetközi verseny",
}

type RawRaceEvent = {
  id?: unknown
  slug?: unknown
  title?: unknown
  start_ms?: unknown
  end_ms?: unknown
  location?: unknown
  category?: unknown
  eventMeta?: {
    host?: unknown
    homepage?: unknown
    boatClasses?: { boatClass?: { name?: unknown } | null }[] | null
  } | null
}

const budapestDateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Budapest" })

// A forrás *_iso mezői hibás eltolással érkeznek (helyi éjfél UTC-ként, +02:00 jelöléssel),
// ezért a dátumot az epoch ms értékből, budapesti időzónában számoljuk.
function toBudapestDate(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? budapestDateFormat.format(new Date(value)) : null
}

// A forrás a hiányzó mezőt néha "$undefined" szövegként küldi; ez nem adat.
function cleanText(value: unknown) {
  const text = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : ""
  return text && text !== "$undefined" ? text : null
}

// A Next.js oldal a naptár adatait a self.__next_f.push([1,"..."]) hívásokban küldi;
// ezekből fűzzük össze a payloadot, és kiolvassuk belőle az "events" tömböt.
export function extractRaceEvents(html: string): RawRaceEvent[] {
  let payload = ""
  for (const match of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    payload += JSON.parse(match[1]) as string
  }

  const marker = '"events":['
  const start = payload.indexOf(marker)
  if (start < 0) throw new Error("A versenynaptár adatai nem találhatók az oldalon.")

  let depth = 0
  let inString = false
  for (let index = start + marker.length - 1; index < payload.length; index++) {
    const character = payload[index]
    if (inString) {
      if (character === "\\") index++
      else if (character === '"') inString = false
      continue
    }
    if (character === '"') inString = true
    else if (character === "[") depth++
    else if (character === "]" && --depth === 0) {
      return JSON.parse(payload.slice(start + marker.length - 1, index + 1)) as RawRaceEvent[]
    }
  }

  throw new Error("A versenynaptár adatai hiányosak.")
}

// A naptár helyneveit a helylista szabályos nevére javítja („Siofok” → „Siófok”, „Bdacsony” → „Badacsony”). Ami nem
// egyszerűen egy település ismert alakja (kikötő, több hely, ismeretlen), változatlan marad.
export function fixRaceLocation(location: string) {
  return canonicalPlaceName(location) ?? location
}

// A korábban mentett példányokat is ugyanígy javítjuk, amikor kiszolgáljuk őket.
export function fixRaceLocations<T extends { location: string }>(races: T[]): T[] {
  return races.map((race) => {
    const location = fixRaceLocation(race.location)
    return location === race.location ? race : { ...race, location }
  })
}

export function normalizeRaceEvents(events: RawRaceEvent[]): RaceCalendarEntry[] {
  const entries: RaceCalendarEntry[] = []

  for (const event of events) {
    const title = cleanText(event.title)
    const slug = cleanText(event.slug)
    const startDate = toBudapestDate(event.start_ms)
    const endDate = toBudapestDate(event.end_ms) ?? startDate
    if (typeof event.id !== "number" || !title || !slug || !startDate || !endDate) continue

    const boatClasses = Array.from(new Set(
      (event.eventMeta?.boatClasses ?? [])
        .map((item) => cleanText(item?.boatClass?.name))
        .filter((name): name is string => Boolean(name)),
    ))
    const homepage = cleanText(event.eventMeta?.homepage)

    entries.push({
      id: event.id,
      title,
      startDate,
      endDate: endDate < startDate ? startDate : endDate,
      oneDay: endDate <= startDate,
      location: fixRaceLocation(cleanText(event.location) ?? ""),
      category: typeof event.category === "number" ? CATEGORY_LABELS[event.category] ?? null : null,
      host: cleanText(event.eventMeta?.host),
      boatClasses,
      homepage: homepage && /^https?:\/\//i.test(homepage) ? homepage : null,
      detailsUrl: `https://mvszhirdetotabla.hu/${encodeURIComponent(slug)}`,
    })
  }

  return entries.sort((first, second) => first.startDate.localeCompare(second.startDate) || first.title.localeCompare(second.title, "hu"))
}

export function parseRaceCalendarHtml(html: string) {
  return normalizeRaceEvents(extractRaceEvents(html))
}

// Kishajós és ifjúsági osztályok: egy-két fős hajók, ezekre nem keresnek legénységet. A naptár ugyanabban a
// listában hozza őket, mint a nagyhajós versenyeket.
const SMALL_BOAT_CLASSES = [
  /^optimist\b/,
  /^ilca\b/,
  /^laser\b/,
  /^420$/,
  /^470$/,
  /^29er/,
  /^49er/,
  /^rs ?(feva|aero|\d{3})\b/,
  /^o'?pen ?skiff$/,
  /^skiff\b/,
  /^finn$/,
  /^kalóz\b/,
  /^flying dutchman$/,
  /^repülő hollandi$/,
  /^flaar 18$/,
  /^formula 1[68]$/,
  /^nacra\b/,
  /láb alatti katamarán/,
  /^star$/,
  /^europe$/,
  /^cadet$/,
  /^sikló$/,
  /^byte\b/,
  /^d-?one$/,
  /^2\.4/,
  /^techno\b/,
  /^iqfoil\b/,
  /^wing ?foil\b/,
  // Rádióirányítású modellhajó.
  /^iom$/,
]

export function isSmallBoatClass(name: string) {
  const normalized = name.trim().toLocaleLowerCase("hu")
  return SMALL_BOAT_CLASSES.some((pattern) => pattern.test(normalized))
}

// Nagyhajós a verseny, ha legalább egy osztálya nem kishajós. Osztály nélkül nem tudjuk, ezért azt is ide soroljuk.
export function isBigBoatRace(race: Pick<RaceCalendarEntry, "boatClasses">) {
  const classes = race.boatClasses.map((name) => name.trim()).filter((name) => name && name.toLocaleLowerCase("hu") !== "törölve")
  return classes.length === 0 || classes.some((name) => !isSmallBoatClass(name))
}

// Az esemény megjegyzés mezőjébe kerülő összefoglaló.
export function buildRaceNotes(race: RaceCalendarEntry) {
  return [
    // A sima „Verseny” kategória csak az esemény típusát ismételné; a bajnokság, a ranglista és a nemzetközi verseny mond valamit.
    race.category && race.category !== CATEGORY_LABELS[4] ? `Kategória: ${race.category}` : null,
    race.host ? `Rendező: ${race.host}` : null,
    `Versenykiírás és részletek: ${race.detailsUrl}`,
    race.homepage ? `Honlap: ${race.homepage}` : null,
  ].filter(Boolean).join("\n")
}

// Felvette-e már a kapitány ezt a versenyt a hajó eseményei közé. A naptárból választott versenynél a megjegyzésben ott a
// kiírás linkje (buildRaceNotes); a kézzel felvettnél a kezdőnap és a név egyezése dönt (kis- és nagybetű, szóközök nélkül).
export function isRaceAlreadyAdded(
  race: Pick<RaceCalendarEntry, "title" | "startDate" | "detailsUrl">,
  events: { title: string; startDate: string; details: string }[],
) {
  const normalize = (value: string) => value.toLocaleLowerCase("hu").replace(/\s+/g, " ").trim()
  const title = normalize(race.title)
  return events.some(
    (event) =>
      (event.details ?? "").includes(race.detailsUrl) ||
      (event.startDate === race.startDate && normalize(event.title) === title),
  )
}
