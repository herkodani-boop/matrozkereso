// Események közös megjelenítése: a felület és a levelek ugyanígy írják ki a napot, a találkozót és a helyszínt.
// A dátumok naptári napok ("2027-05-08"), ezért UTC délben, időzónától függetlenül formázzuk őket.

const TIME_ZONE = "Europe/Budapest"
const DAY_MS = 86_400_000

const dayFormat = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: "UTC" })
const monthFormat = new Intl.DateTimeFormat("hu-HU", { month: "long", timeZone: "UTC" })
const weekdayFormat = new Intl.DateTimeFormat("hu-HU", { weekday: "long", timeZone: "UTC" })
// Az en-CA alak éppen az, amit az adatbázis is használ: 2027-05-08.
const keyFormat = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TIME_ZONE })
const hourFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE })

function noon(dateKey: string) {
  return new Date(`${dateKey}T12:00:00Z`)
}

// A szerver UTC-ben jár, a "ma" viszont a magyar naptár szerinti nap.
export function budapestDateKey(now = new Date()) {
  return keyFormat.format(now)
}

export function budapestHour(now = new Date()) {
  return Number(hourFormat.format(now))
}

export function daysBetween(fromKey: string, toKey: string) {
  return Math.round((noon(toKey).getTime() - noon(fromKey).getTime()) / DAY_MS)
}

export function capitalizeFirst(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

// Helyszín és kikötő: nagy kezdőbetűvel mentjük („balatonalmádi” → „Balatonalmádi”). A változatlanul hagyott régi érték
// betűre úgy marad, ahogy volt, így attól, hogy a kapitány mást javít, nem számít a helyszín változásának (levél sem megy).
export function placeName(value: string, previous?: string | null) {
  const text = value.trim()
  return previous != null && text === previous.trim() ? previous : capitalizeFirst(text)
}

// "május 8."
export function formatDay(dateKey: string) {
  return dayFormat.format(noon(dateKey))
}

export function weekdayName(dateKey: string) {
  return weekdayFormat.format(noon(dateKey))
}

// 0: vasárnap … 6: szombat
export function weekdayIndex(dateKey: string) {
  return noon(dateKey).getUTCDay()
}

// "május 8., szombat", "június 5–6., szombat–vasárnap", "július 30. – augusztus 2."
export function formatEventDays(startDate: string, endDate: string | null) {
  if (!endDate || endDate === startDate) return `${formatDay(startDate)}, ${weekdayName(startDate)}`
  const start = noon(startDate)
  const end = noon(endDate)
  if (start.getUTCMonth() !== end.getUTCMonth()) return `${formatDay(startDate)} – ${formatDay(endDate)}`
  return `${monthFormat.format(start)} ${start.getUTCDate()}–${end.getUTCDate()}., ${weekdayName(startDate)}–${weekdayName(endDate)}`
}

// "szombat", többnaposnál "szombat–vasárnap"; egy hétnél hosszabbnál csak a kezdőnap.
export function weekdayRange(startDate: string, endDate: string | null) {
  const days = endDate ? daysBetween(startDate, endDate) : 0
  return days > 0 && days < 7 ? `${weekdayName(startDate)}–${weekdayName(endDate as string)}` : weekdayName(startDate)
}

// Az adatbázis "08:00:00" alakban adja, mi "8:00"-nak írjuk.
export function formatMeetingTime(value: string | null | undefined) {
  const match = /^(\d{1,2}):(\d{2})/.exec(value ?? "")
  return match ? `${Number(match[1])}:${match[2]}` : null
}

// Melyik esti levél viszi a most történt változást; a napi futás 17 óra után indul.
export function nextDigestLabel(now = new Date()) {
  return budapestHour(now) < 17 ? "ma esti" : "holnap esti"
}

// Az "Egyéb" címke nem mond semmit az eseményről, ezért nem írjuk ki.
export function eventTypeLabel(type: string | null | undefined) {
  const label = type?.trim() ?? ""
  return label && label !== "Egyéb" ? label : null
}

// Megjegyzés nélkül a felület korábban ezt a szöveget mentette; ez nem a kapitány üzenete.
const EMPTY_NOTE = "Nincs megjegyzés."

export function eventNote(notes: string | null | undefined) {
  const note = notes?.trim() ?? ""
  return note === EMPTY_NOTE ? "" : note
}

export function mapUrl(location: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`
}

// "Anna", "Anna és Máté", "Anna, Máté és Réka"
export function joinWithAnd(parts: string[]) {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} és ${parts.at(-1)}` : (parts[0] ?? "")
}

// Magyar sorrendben a keresztnév áll a végén; így a "Kissné Nagy Éva" is "Éva".
export function givenName(fullName: string | null | undefined) {
  return fullName?.trim().split(/\s+/).at(-1) || ""
}
