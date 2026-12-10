import { adLastDay } from "@/lib/ad-visibility"
import { MAX_CUSTOM_ROLE_LENGTH, crewRoleLabel, normalizeCrewRoles } from "@/lib/crew-roles"
import { budapestDateKey, formatEventDays } from "@/lib/event-format"
import type { Commitment, Level } from "@/lib/mock-data"

// A hirdetések közös szabályai: a nyilvános cím, a napok kiírása, az állapotok és a szerkesztés ellenőrzése. A
// böngésző és a szerver is ezt használja; az adatokat a lib/listing-data.ts tölti be.

// ----- Cím -----

const MAX_SLUG_LENGTH = 50

// "Balatoni Évadnyitó" → "balatoni-evadnyito"
export function listingSlug(title: string | null | undefined) {
  const slug = (title ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
  if (slug.length <= MAX_SLUG_LENGTH) return slug
  return slug.slice(0, MAX_SLUG_LENGTH + 1).replace(/-[^-]*$/, "").slice(0, MAX_SLUG_LENGTH)
}

// A cím végén az azonosító eleje áll, így a link akkor is él, ha a kapitány később átnevezi az eseményt.
export function listingPath({ id, title }: { id: string; title: string | null | undefined }) {
  return `/hirdetes/${[listingSlug(title), id.slice(0, 8)].filter(Boolean).join("-")}`
}

// A címből az azonosítók tartománya, amelyben keresni kell. Teljes azonosítót is elfogad.
export function readListingPath(value: string) {
  const key = value.trim().toLowerCase()
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(key)) return { from: key, to: key, slug: "" }
  const match = /^(?:([a-z0-9-]*)-)?([0-9a-f]{8})$/.exec(key)
  if (!match) return null
  return { from: `${match[2]}-0000-0000-0000-000000000000`, to: `${match[2]}-ffff-ffff-ffff-ffffffffffff`, slug: match[1] ?? "" }
}

// ----- Napok és szövegek -----

type ListingDays = { commitment: string | null; startDate: string | null; endDate: string | null; dateText?: string | null }

const monthFormat = new Intl.DateTimeFormat("hu-HU", { month: "long", timeZone: "UTC" })

function isMonthEnd(dateKey: string) {
  const next = new Date(`${dateKey}T12:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.getUTCDate() === 1
}

// "május 8., szombat", "június 5–6., szombat–vasárnap"; egész hónapokból álló szezonnál "május–október".
// short: felsoroláshoz, a többnapos alkalom a napok neve nélkül.
export function formatListingDays({ commitment, startDate, endDate, dateText }: ListingDays, short = false) {
  if (!startDate) return dateText?.trim() ?? ""
  if (commitment === "szezon" && endDate && startDate.endsWith("-01") && isMonthEnd(endDate)) {
    const [from, to] = [startDate, endDate].map((day) => monthFormat.format(new Date(`${day}T12:00:00Z`)))
    return from === to ? from : `${from}–${to}`
  }
  const days = formatEventDays(startDate, endDate)
  return short && endDate && endDate !== startDate ? days.split(", ")[0] : days
}

// "2 főt keresünk" a kapitány szavával, "2 főt keresnek" a látogatónak.
export function crewWanted(count: number | null, speaker: "captain" | "visitor") {
  const verb = speaker === "captain" ? "keresünk" : "keresnek"
  return count ? `${count} főt ${verb}` : `Legénységet ${verb}`
}

// A hirdetés képén és oldalán: mire szól.
export function commitmentLabel(commitment: string | null, eventType: string | null) {
  if (commitment === "szezon") return "Egész szezonra"
  if (eventType === "Verseny") return "Egy versenyre"
  if (eventType === "Edzés") return "Egy edzésre"
  return "Egy alkalomra"
}

type Shared = ListingDays & { title: string; location: string; crewNeeded: number | null; level: string; boatName: string }

// A megosztott link címe és leírása: "2 főt keresünk: Balatoni Évadnyitó, május 8."
export function listingShareTitle(listing: Pick<Shared, "title" | "crewNeeded"> & ListingDays) {
  const days = formatListingDays(listing, true).split(", ")[0]
  return `${crewWanted(listing.crewNeeded, "captain")}: ${[listing.title, days].filter(Boolean).join(", ")}`
}

export function listingShareDescription({ boatName, location, level }: Pick<Shared, "boatName" | "location" | "level">) {
  const place = [boatName, location].filter(Boolean).join(", ")
  return `${place ? `${place}. ` : ""}${level === "kezdo" ? "Kezdőbarát, jelentkezz" : "Jelentkezz"} egy rövid üzenettel.`
}

// ----- Állapot -----

// open: lehet jelentkezni; full: elérte a jelentkezők korlátját; closed: a kapitány lezárta; past: elmúlt;
// cancelled: az eseménye elmarad.
export type ListingState = "open" | "full" | "closed" | "past" | "cancelled"

type StateInput = {
  is_active: boolean
  cancelled_at: string | null
  commitment: string | null
  start_date: string | null
  end_date: string | null
  max_applicants: number | null
}

export function listingState(ad: StateInput, activeApplications: number, todayKey = budapestDateKey()): ListingState {
  if (ad.cancelled_at) return "cancelled"
  const lastDay = adLastDay(ad)
  if (lastDay !== null && lastDay < todayKey) return "past"
  if (!ad.is_active) return "closed"
  return ad.max_applicants !== null && activeApplications >= ad.max_applicants ? "full" : "open"
}

export function toLevel(value: unknown): Level {
  return value === "kezdo" || value === "profi" ? value : "halado"
}

export function toCommitment(value: unknown): Commitment {
  return value === "szezon" ? "szezon" : "egy-verseny"
}

// ----- Jelentkezés üzenete -----

// Az adatbázis 500 jelet enged; ebbe a választott poszt sora is belefér.
export const MAX_APPLICATION_TEXT = 400
const ROLE_LINE = "Jelentkezett pozíció: "

// Ha a hirdetés több posztra keres embert, a választott poszt az üzenet első sora.
export function buildApplicationMessage(role: string | null, text: string) {
  const parts = [role ? `${ROLE_LINE}${crewRoleLabel(role)}` : "", text.trim().slice(0, MAX_APPLICATION_TEXT)]
  return parts.filter(Boolean).join("\n\n") || null
}

export function splitApplicationMessage(message: string | null | undefined): { role: string | null; text: string } {
  const value = message?.trim() ?? ""
  if (!value.startsWith(ROLE_LINE)) return { role: null, text: value }
  const [first, ...rest] = value.split("\n")
  return { role: first.slice(ROLE_LINE.length).trim() || null, text: rest.join("\n").trim() }
}

// ----- Szerkesztés -----

export const MIN_CREW_NEEDED = 1
export const MAX_CREW_NEEDED = 30
export const MAX_NOTE_LENGTH = 300
const MAX_ROLES = 12

// null: korlátlan. A pro csomag később fizetős lehet, most ingyen kipróbálható.
export const MAX_APPLICANT_OPTIONS: { value: number | null; label: string; pro: boolean }[] = [
  { value: 10, label: "10", pro: false },
  { value: 25, label: "25", pro: false },
  { value: 50, label: "50", pro: true },
  { value: null, label: "Korlátlan", pro: true },
]

export type ListingForm = {
  positions: string[]
  crewNeeded: number
  beginner: boolean
  note: string
  maxApplicants: number | null
  // Csak az önálló hirdetésnél: az eseményhez tartozó az eseményéből kapja.
  title: string
  location: string
  startDate: string
  endDate: string
}

export type ListingFormErrors = Partial<Record<"positions" | "title" | "location" | "startDate" | "endDate", string>>

type CurrentListing = { event_id: string | null; commitment: string | null; start_date: string | null; end_date: string | null }

// current: a hirdetés a mentés előtt. Ami nem változik, azt nem ellenőrizzük újra: egy már elkezdődött szezon üzenete
// is javítható legyen.
export function checkListingForm(form: ListingForm, current: CurrentListing, todayKey = budapestDateKey()): ListingFormErrors {
  const errors: ListingFormErrors = {}
  if (form.positions.length === 0) errors.positions = "Jelölj be legalább egy posztot."
  if (current.event_id) return errors

  const season = current.commitment === "szezon"
  if (!form.title.trim()) errors.title = "Adj címet a hirdetésnek."
  if (!form.location.trim()) errors.location = "Add meg a helyszínt."
  if (!form.startDate) errors.startDate = season ? "Add meg a szezon kezdetét." : "Add meg a napot."
  else if (!season && form.startDate !== current.start_date && form.startDate < todayKey) errors.startDate = "Ez a nap már elmúlt."
  if (season && !form.endDate) errors.endDate = "Add meg a szezon végét."
  else if (form.endDate && form.startDate && form.endDate < form.startDate) errors.endDate = "A vége nem lehet korábban, mint a kezdete."
  else if (season && form.endDate !== (current.end_date ?? "") && form.endDate < todayKey) errors.endDate = "Ez a nap már elmúlt."
  return errors
}

function readDateKey(value: unknown) {
  const text = typeof value === "string" ? value.trim() : ""
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? text : ""
}

// A böngészőből érkező adat; amit nem ismerünk fel, abból üres vagy alapérték lesz, és az ellenőrzés jelzi.
export function readListingForm(body: Record<string, unknown>): ListingForm {
  const text = (value: unknown, length: number) => (typeof value === "string" ? value.trim().slice(0, length) : "")
  const crewNeeded = Math.round(Number(body.crewNeeded))
  const limit = MAX_APPLICANT_OPTIONS.find((option) => option.value === body.maxApplicants)
  return {
    positions: normalizeCrewRoles(body.positions).map((role) => role.slice(0, MAX_CUSTOM_ROLE_LENGTH)).slice(0, MAX_ROLES),
    crewNeeded: Number.isFinite(crewNeeded) ? Math.min(MAX_CREW_NEEDED, Math.max(MIN_CREW_NEEDED, crewNeeded)) : MIN_CREW_NEEDED,
    beginner: body.beginner === true,
    note: text(body.note, MAX_NOTE_LENGTH),
    maxApplicants: limit ? limit.value : 25,
    title: text(body.title, 120),
    location: text(body.location, 120),
    startDate: readDateKey(body.startDate),
    endDate: readDateKey(body.endDate),
  }
}

// A régi nézetek által használt szöveges dátum: "2027. 05. 08." vagy "2027. 06. 05. – 2027. 06. 06."
export function listingDateText(startDate: string, endDate: string | null) {
  const write = (day: string) => day.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$1. $2. $3.")
  return endDate ? `${write(startDate)} – ${write(endDate)}` : write(startDate)
}
