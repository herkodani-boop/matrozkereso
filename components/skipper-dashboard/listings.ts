import { isMatchingListingToEvent } from "@/components/skipper-dashboard/format-utils"
import type { EventItem, Listing } from "@/components/skipper-dashboard/types"
import { authorizedFetch } from "@/components/crew/crew-data"
import { isAdVisibleByDate } from "@/lib/ad-visibility"
import { crewRoleLabel, normalizeCrewRoles } from "@/lib/crew-roles"
import { capitalizeFirst } from "@/lib/event-format"
import { formatListingDays, listingDateText, toCommitment, toLevel, type ListingForm, type ListingFormErrors } from "@/lib/listing"

// A kapitány hirdetései a Hajóm oldalon: az adatbázis sorai, a kiírásuk, és ahogy az eseményüket követik.

export type AdRow = {
  id: string
  event_id: string | null
  commitment: string | null
  title: string | null
  location: string | null
  date_text: string | null
  start_date: string | null
  end_date: string | null
  positions: unknown[] | null
  crew_needed: number | null
  experience_level: string | null
  captain_note: string | null
  max_applicants: number | null
  is_active: boolean
  cancelled_at: string | null
}

// A lezárt, az elmaradt és a lejárt hirdetés a korábbiak közé kerül.
function isHistorical(listing: Pick<Listing, "commitment" | "startDate" | "endDate" | "isActive">) {
  return !listing.isActive || !isAdVisibleByDate({ commitment: listing.commitment, start_date: listing.startDate, end_date: listing.endDate })
}

export function toListing(ad: AdRow, applicants: Listing["applicants"] = []): Listing {
  const listing = {
    id: String(ad.id),
    eventId: ad.event_id ? String(ad.event_id) : null,
    commitment: toCommitment(ad.commitment),
    event: ad.title?.trim() || "Hirdetés",
    location: ad.location?.trim() ?? "",
    date: ad.date_text ?? "",
    startDate: ad.start_date,
    endDate: ad.end_date,
    roles: normalizeCrewRoles(ad.positions),
    crewNeeded: ad.crew_needed,
    level: toLevel(ad.experience_level),
    note: ad.captain_note?.trim() ?? "",
    maxApplicants: ad.max_applicants,
    isActive: ad.is_active !== false,
    isCancelled: Boolean(ad.cancelled_at),
    applicants,
  }
  return { ...listing, isHistorical: isHistorical(listing) }
}

// Az adatbázis az esemény mentésekor a hirdetését is átírja (listing-follows-event-migration.sql); itt a már betöltött
// lista igazodik hozzá. after nélkül az eseményt törölték.
export function followEvent(listings: Listing[], before: EventItem, after: { title: string; location: string; startDate: string; endDate: string } | null): Listing[] {
  return listings.map((listing) => {
    if (!isMatchingListingToEvent(listing, before)) return listing
    if (!after) return { ...listing, eventId: null, isActive: false, isCancelled: true, isHistorical: true }
    const endDate = after.endDate || null
    const next = { ...listing, eventId: before.id, event: after.title, location: after.location, startDate: after.startDate, endDate, date: listingDateText(after.startDate, endDate) }
    return { ...next, isHistorical: isHistorical(next) }
  })
}

// "Május 8., szombat · Balatonfüred"
export function listingWhenAndWhere(listing: Pick<Listing, "commitment" | "startDate" | "endDate" | "date" | "location">) {
  return [capitalizeFirst(formatListingDays({ ...listing, dateText: listing.date })), listing.location].filter(Boolean).join(" · ")
}

// "2 fő: segítő legénység, orrvitorla-kezelő"
export function listingWanted({ crewNeeded, roles }: Pick<Listing, "crewNeeded" | "roles">) {
  const names = (roles.length > 0 ? roles : ["mancsaft"]).map((role) => crewRoleLabel(role).toLowerCase()).join(", ")
  return crewNeeded ? `${crewNeeded} fő: ${names}` : capitalizeFirst(names)
}

export class ListingFormError extends Error {
  constructor(message: string, readonly fields: ListingFormErrors) {
    super(message)
  }
}

// applicants: hány jelentkező kap levelet, mert más lett a nap vagy a helyszín.
export async function saveListing(listingId: string, form: ListingForm): Promise<{ ad: AdRow; applicants: number }> {
  const response = await authorizedFetch("/api/listings/update", { method: "POST", body: JSON.stringify({ listingId, ...form }) })
  const result = (await response.json().catch(() => ({}))) as { ok?: boolean; listing?: AdRow; applicants?: number; error?: string; errors?: ListingFormErrors }
  if (!response.ok || !result.ok || !result.listing) throw new ListingFormError(result.error || "A hirdetést most nem sikerült menteni. Próbáld újra.", result.errors ?? {})
  return { ad: result.listing, applicants: result.applicants ?? 0 }
}

// "A jelentkeződnek is írunk róla." / "A 3 jelentkeződnek írunk róla."
export function applicantsToldText(count: number, alsoTeam = false) {
  if (count === 0) return ""
  return `A ${count === 1 ? "" : `${count} `}jelentkeződnek${alsoTeam ? " is" : ""} írunk róla.`
}
