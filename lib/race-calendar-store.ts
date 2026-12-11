import type { SupabaseClient } from "@supabase/supabase-js"
import { parseRaceCalendarHtml, RACE_CALENDAR_SOURCE_URL, type RaceCalendarEntry } from "@/lib/race-calendar"
import snapshot2027 from "@/lib/race-calendar-2027.json"

// A versenynaptár utolsó jó példánya. A napi futás évenként letölti a hunsail.hu-ról, és ha a letöltés hihető, elmenti a
// projekt zárt tárolójába (Supabase → Storage → versenynaptar). Az /api/race-calendar ezt adja, ha a hunsail.hu nem
// érhető el, vagy gyanúsan kevés versenyt hoz (például mert átalakult az oldal szerkezete).

export type SavedRaceCalendar = { fetchedAt: string; races: RaceCalendarEntry[] }
export type RaceCalendarSync = { counts: Record<number, number | null>; warnings: string[] }

const BUCKET = "versenynaptar"
// Ha egy letöltés az előző jó példány felénél kevesebb versenyt hoz, nem hisszük el.
const MIN_SHARE = 0.5

// Arra az esetre, ha még nincs mentett példány (például a teszten, ahol nincs napi futás).
export const BUNDLED_RACE_CALENDARS: Record<number, SavedRaceCalendar> = {
  2027: snapshot2027,
}

export async function fetchRaceCalendar(year: number, init: RequestInit = {}) {
  const response = await fetch(`${RACE_CALENDAR_SOURCE_URL}?ev=${year}`, {
    ...init,
    headers: { "User-Agent": "Matrozkereso/1.0 (+https://www.matrozkereso.com)" },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return parseRaceCalendarHtml(await response.text())
}

// Hihető-e a letöltés az előző jó példányhoz képest. Üres naptár csak akkor jó, ha eddig sem volt benne semmi (a jövő
// évi naptár sokáig üres).
export function isPlausible(races: RaceCalendarEntry[], previous: SavedRaceCalendar | null | undefined) {
  return races.length >= (previous?.races.length ?? 0) * MIN_SHARE
}

function isMissing(error: { message: string }) {
  const { status, statusCode } = error as { status?: unknown; statusCode?: unknown }
  return status === 404 || String(statusCode) === "404" || /not.?found/i.test(error.message)
}

// Nincs még mentett példány: null. Más hiba (például a tároló nem érhető el): kivétel.
export async function loadSavedRaceCalendar(adminClient: SupabaseClient, year: number): Promise<SavedRaceCalendar | null> {
  const { data, error } = await adminClient.storage.from(BUCKET).download(`${year}.json`)
  if (error) {
    if (isMissing(error)) return null
    throw error
  }
  const saved = JSON.parse(await data.text()) as Partial<SavedRaceCalendar> | null
  if (typeof saved?.fetchedAt !== "string" || !Array.isArray(saved.races)) throw new Error(`A mentett ${year}. évi versenynaptár hibás.`)
  return { fetchedAt: saved.fetchedAt, races: saved.races }
}

const savedDate = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: "Europe/Budapest" })

// Mit lát a kapitány, amíg a letöltés nem jó: ugyanazt, amit az /api/race-calendar ilyenkor ad.
function describeFallback(saved: SavedRaceCalendar | null, bundled: SavedRaceCalendar | undefined) {
  const calendar = saved ?? bundled
  if (!calendar) return "A kapitányok addig nem látják ezt az évet."
  return `A kapitányok addig a ${saved ? "mentett" : "beépített"} példányt látják (${savedDate.format(new Date(calendar.fetchedAt))}, ${calendar.races.length} verseny).`
}

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error))

async function syncYear(adminClient: SupabaseClient, year: number, required: boolean, now: Date): Promise<{ count: number | null; warning?: string }> {
  let saved: SavedRaceCalendar | null
  try {
    saved = await loadSavedRaceCalendar(adminClient, year)
  } catch (error) {
    return { count: null, warning: `A mentett ${year}. évi versenynaptár nem olvasható (${reason(error)}).` }
  }
  const bundled = BUNDLED_RACE_CALENDARS[year]
  const previous = saved ?? bundled

  let races: RaceCalendarEntry[]
  try {
    races = await fetchRaceCalendar(year, { cache: "no-store" })
  } catch (error) {
    // A jövő évi naptár még hiányozhat; csak akkor szólunk, ha kell, vagy ha már volt belőle jó példány.
    return { count: null, warning: required || previous ? `A ${year}. évi versenynaptár letöltése nem sikerült (${reason(error)}). ${describeFallback(saved, bundled)}` : undefined }
  }

  if (!isPlausible(races, previous)) {
    return {
      count: races.length,
      warning: `A ${year}. évi versenynaptár gyanúsan kevés versenyt hozott: ${races.length}, az előző jó példányban ${previous?.races.length} volt. Lehet, hogy átalakult a ${RACE_CALENDAR_SOURCE_URL} oldal. ${describeFallback(saved, bundled)}`,
    }
  }
  if (races.length > 0) {
    const { error } = await adminClient.storage
      .from(BUCKET)
      .upload(`${year}.json`, Buffer.from(JSON.stringify({ fetchedAt: now.toISOString(), races })), { contentType: "application/json", upsert: true })
    if (error) return { count: races.length, warning: `A ${year}. évi versenynaptár mentése nem sikerült (${error.message}).` }
  }
  return { count: races.length }
}

// A napi futás lépése: az idei és a jövő évi naptár, mert a versenyválasztó is ezt a kettőt mutatja.
export async function syncRaceCalendars(adminClient: SupabaseClient, currentYear: number, now = new Date()): Promise<RaceCalendarSync> {
  const { error: bucketError } = await adminClient.storage.createBucket(BUCKET, { public: false })
  if (bucketError && !/already exists/i.test(bucketError.message)) throw bucketError

  const years = [currentYear, currentYear + 1]
  const results = await Promise.all(years.map((year) => syncYear(adminClient, year, year === currentYear, now)))
  return {
    counts: Object.fromEntries(years.map((year, index) => [year, results[index].count])),
    warnings: results.flatMap((result) => (result.warning ? [result.warning] : [])),
  }
}
