import type { SupabaseClient } from "@supabase/supabase-js"
import { firstRow } from "@/lib/api-request"
import { normalizeCrewRoles } from "@/lib/crew-roles"
import { budapestDateKey, givenName } from "@/lib/event-format"
import { listingPath, listingSlug, listingState, readListingPath, toCommitment, toLevel, type ListingState } from "@/lib/listing"
import type { Commitment, Level } from "@/lib/mock-data"

// A hirdetés nyilvános oldalának adatai. A service role klienssel fut, mert a lezárt hirdetés linkjének is meg kell
// nyílnia; ezért itt döntjük el, mi látszik. A kapitánynak csak a keresztneve kerül ki, elérhetőség nem.

export type PublicListing = {
  id: string
  path: string
  state: ListingState
  title: string
  commitment: Commitment
  eventType: string | null
  startDate: string | null
  endDate: string | null
  dateText: string
  location: string
  crewNeeded: number | null
  level: Level
  roles: string[]
  note: string | null
  captainId: string
  captainName: string
  boat: { id: string; name: string; type: string; imageUrl: string | null; focusX: number; focusY: number }
}

export type ListingSummary = {
  id: string
  path: string
  title: string
  commitment: Commitment
  startDate: string | null
  endDate: string | null
  dateText: string
  boatName: string
  crewNeeded: number | null
  beginner: boolean
  captainId: string
}

type BoatRow = { id: string; name: string | null; type: string | null; image_url: string | null; original_image_url: string | null; is_deleted: boolean }
type AdRow = {
  id: string
  user_id: string
  title: string | null
  location: string | null
  date_text: string | null
  start_date: string | null
  end_date: string | null
  commitment: string | null
  positions: unknown[] | null
  crew_needed: number | null
  experience_level: string | null
  captain_note: string | null
  max_applicants: number | null
  image_focus_x: number
  image_focus_y: number
  is_active: boolean
  cancelled_at: string | null
  boat: BoatRow | BoatRow[] | null
  event: { type: string | null } | { type: string | null }[] | null
}

const COLUMNS =
  "id, user_id, title, location, date_text, start_date, end_date, commitment, positions, crew_needed, experience_level, captain_note, max_applicants, image_focus_x, image_focus_y, is_active, cancelled_at, boat:boats(id, name, type, image_url, original_image_url, is_deleted), event:boat_events(type)"
// Egy lekérdezésben ennyi közelgő hirdetést nézünk meg; a betelteket kihagyva is marad belőle ajánlani.
const CANDIDATES = 24

async function loadCaptains(adminClient: SupabaseClient, userIds: string[]) {
  const { data, error } = await adminClient.from("users").select("id, full_name").in("id", Array.from(new Set(userIds))).eq("is_deleted", false).eq("is_banned", false)
  if (error) throw error
  return new Map((data ?? []).map((row) => [String(row.id), givenName(row.full_name)]))
}

// A hirdetés a címe alapján; töröltnél és letiltott kapitánynál null. Adatbázishibánál kivételt dob.
export async function loadListing(adminClient: SupabaseClient, slug: string): Promise<PublicListing | null> {
  const key = readListingPath(slug)
  if (!key) return null
  const { data, error } = await adminClient.from("ads").select(COLUMNS).gte("id", key.from).lte("id", key.to).eq("is_deleted", false).limit(5)
  if (error) throw error
  const rows = (data ?? []) as unknown as AdRow[]
  // Azonos kezdetű azonosítónál (ez szinte kizárt) a cím dönt.
  const ad = rows.find((row) => listingSlug(row.title) === key.slug) ?? rows[0]
  const boat = firstRow(ad?.boat)
  if (!ad || !boat || boat.is_deleted) return null

  const [captains, applications] = await Promise.all([
    loadCaptains(adminClient, [ad.user_id]),
    adminClient.from("applications").select("id", { count: "exact", head: true }).eq("ad_id", ad.id).neq("status", "rejected"),
  ])
  if (applications.error) throw applications.error
  const captainName = captains.get(String(ad.user_id))
  if (captainName === undefined) return null
  const roles = normalizeCrewRoles(ad.positions)

  return {
    id: String(ad.id),
    path: listingPath({ id: String(ad.id), title: ad.title }),
    state: listingState(ad, applications.count ?? 0),
    title: ad.title?.trim() || "Hirdetés",
    commitment: toCommitment(ad.commitment),
    eventType: firstRow(ad.event)?.type ?? null,
    startDate: ad.start_date,
    endDate: ad.end_date,
    dateText: ad.date_text?.trim() ?? "",
    location: ad.location?.trim() ?? "",
    crewNeeded: ad.crew_needed,
    level: toLevel(ad.experience_level),
    roles: roles.length > 0 ? roles : ["mancsaft"],
    note: ad.captain_note?.trim() || null,
    captainId: String(ad.user_id),
    captainName: captainName || "A kapitány",
    boat: {
      id: String(boat.id),
      name: boat.name?.trim() || "Hajó",
      type: boat.type?.trim() ?? "",
      imageUrl: boat.original_image_url ?? boat.image_url ?? null,
      focusX: ad.image_focus_x,
      focusY: ad.image_focus_y,
    },
  }
}

// Más nyitott hirdetések, a legközelebbi alkalommal elöl. Hibánál üres: az oldal enélkül is teljes.
export async function loadOtherListings(adminClient: SupabaseClient, exceptId: string | null, limit: number): Promise<ListingSummary[]> {
  try {
    const todayKey = budapestDateKey()
    let query = adminClient
      .from("ads")
      .select(COLUMNS)
      .eq("is_active", true)
      .eq("is_deleted", false)
      .or(`and(commitment.eq.egy-verseny,start_date.gte.${todayKey}),and(commitment.eq.szezon,end_date.gte.${todayKey})`)
      .order("start_date")
      .order("id")
      .limit(CANDIDATES)
    if (exceptId) query = query.neq("id", exceptId)
    const { data, error } = await query
    if (error) throw error
    const rows = (data ?? []) as unknown as AdRow[]
    if (rows.length === 0) return []

    const [captains, counts] = await Promise.all([
      loadCaptains(adminClient, rows.map((row) => row.user_id)),
      adminClient.from("public_application_counts").select("ad_id, active_application_count").in("ad_id", rows.map((row) => row.id)),
    ])
    if (counts.error) throw counts.error
    const applications = new Map((counts.data ?? []).map((row) => [String(row.ad_id), Number(row.active_application_count)]))

    return rows
      .flatMap((ad) => {
        const boat = firstRow(ad.boat)
        if (!boat || boat.is_deleted || !captains.has(String(ad.user_id)) || listingState(ad, applications.get(String(ad.id)) ?? 0, todayKey) !== "open") return []
        return [{
          id: String(ad.id),
          path: listingPath({ id: String(ad.id), title: ad.title }),
          title: ad.title?.trim() || "Hirdetés",
          commitment: toCommitment(ad.commitment),
          startDate: ad.start_date,
          endDate: ad.end_date,
          dateText: ad.date_text?.trim() ?? "",
          boatName: boat.name?.trim() || "Hajó",
          crewNeeded: ad.crew_needed,
          beginner: ad.experience_level === "kezdo",
          captainId: String(ad.user_id),
        }]
      })
      .slice(0, limit)
  } catch (error) {
    console.error("A többi szabad hely lekérdezési hibája:", error)
    return []
  }
}

// A keresőknek: minden nyitott hirdetés címe és utolsó változása. Hibánál üres, a többi oldal enélkül is bekerül.
export async function loadSitemapListings(adminClient: SupabaseClient, limit = 1000): Promise<{ path: string; lastModified: string }[]> {
  try {
    const todayKey = budapestDateKey()
    const { data, error } = await adminClient
      .from("ads")
      .select("id, user_id, title, created_at, facts_changed_at, boat:boats(is_deleted)")
      .eq("is_active", true)
      .eq("is_deleted", false)
      .is("cancelled_at", null)
      .or(`and(commitment.eq.egy-verseny,start_date.gte.${todayKey}),and(commitment.eq.szezon,end_date.gte.${todayKey})`)
      .order("created_at", { ascending: false })
      .limit(limit)
    if (error) throw error
    type Row = { id: string; user_id: string; title: string | null; created_at: string; facts_changed_at: string | null; boat: { is_deleted: boolean } | { is_deleted: boolean }[] | null }
    const rows = (data ?? []) as unknown as Row[]
    if (rows.length === 0) return []
    const captains = await loadCaptains(adminClient, rows.map((row) => row.user_id))
    return rows
      .filter((row) => firstRow(row.boat)?.is_deleted === false && captains.has(String(row.user_id)))
      .map((row) => ({
        path: listingPath({ id: String(row.id), title: row.title }),
        // Csak a nap: az időbélyeg az adatbázisban időzóna nélküli, azzal a keresők érvénytelen dátumnak veszik.
        lastModified: String(row.facts_changed_at && row.facts_changed_at > row.created_at ? row.facts_changed_at : row.created_at).slice(0, 10),
      }))
  } catch (error) {
    console.error("A sitemap hirdetéseinek lekérdezési hibája:", error)
    return []
  }
}
