import type { SupabaseClient } from "@supabase/supabase-js"
import { isAdVisibleByDate } from "@/lib/ad-visibility"
import { isCrewRoleKey, normalizeCrewRoles } from "@/lib/crew-roles"
import { budapestDateKey } from "@/lib/event-format"
import type { Commitment, Level } from "@/lib/mock-data"
import { formatListingDate } from "@/lib/open-listings"

// A Szabad helyek oldal szűrői és lapjai. A szerver az első lapot rajzolja ki, így a keresők és a JavaScript nélküli
// böngészők is látják a hirdetéseket; a böngésző tölti a további lapokat és a szűrés eredményét.

export const ALL = "osszes"
export const PAGE_SIZE = 24

export type SortMode = "soon" | "newest"

// posts: poszt-kulcsok (lib/crew-roles) vagy a kapitány által beírt egyedi posztok.
export type BrowseFilters = { commitment: string; posts: string[]; level: string; search: string; sort: SortMode }

export type ListingRow = {
  id: string
  isOwnListing: boolean
  boatName: string
  boatType: string
  harbor: string
  image: string | null
  imageFocusX: number
  imageFocusY: number
  commitment: Commitment
  event: string
  location: string
  // Olvasható dátum (lib/open-listings formatListingDate); dátum nélkül a kapitány szövege.
  date: string
  startDate: string | null
  endDate: string | null
  createdAt: string | null
  roles: string[]
  crewNeeded: number | null
  level: Level
  applicationStatus: "pending" | "accepted" | "rejected" | null
  maxApplicants: number | null
  activeApplicationCount: number
  // A belépett matróz szintjéhez illik-e (lib/open-listings listingLevelsFor); null: nincs szint szerinti sorrend.
  levelFit?: boolean | null
}

// A szint szerinti két szakasz teljes darabszáma: a matróz szintjéhez illők és a többiek.
export type LevelCounts = { fit: number; rest: number }

export type BrowseResults = { listings: ListingRow[]; totalCount: number | null; hasMore: boolean; nextPage: number; levelCounts?: LevelCounts | null }

export type BrowsePage =
  | { ok: true; listings: ListingRow[]; totalCount: number | null; hasMore: boolean; levelCounts?: LevelCounts | null }
  | { ok: false; message: string }

type BoatEmbed = { id: string; name: string | null; type: string | null; harbor: string | null; image_url: string | null; original_image_url: string | null }
type BrowseAdRow = {
  id: string
  user_id: string
  title: string | null
  date_text: string | null
  location: string | null
  positions: unknown[] | null
  crew_needed: number | null
  commitment: string | null
  experience_level: string | null
  start_date: string | null
  end_date: string | null
  max_applicants: number | null
  created_at: string | null
  image_focus_x: number | null
  image_focus_y: number | null
  boat: BoatEmbed | BoatEmbed[] | null
}

const ADS_SELECT =
  "id, user_id, title, date_text, location, positions, crew_needed, commitment, experience_level, start_date, end_date, max_applicants, created_at, image_focus_x, image_focus_y, boat:boats(id, name, type, harbor, image_url, original_image_url)"

export function readBrowseFilters(params: { get(name: string): string | null }): BrowseFilters {
  const posts = (params.get("post") ?? "").split(",").map((value) => value.trim()).filter(isCrewRoleKey)
  return {
    commitment: params.get("commitment") ?? ALL,
    posts: Array.from(new Set(posts)),
    level: params.get("level") ?? ALL,
    search: params.get("q") ?? "",
    sort: params.get("sort") === "newest" ? "newest" : "soon",
  }
}

// Ha a kulcs egyezik, a korábbi találatok újra felhasználhatók. fit: a matróz szintjéhez illő szintek, a szint
// szerinti sorrend miatt ez is a kulcs része.
export function browseResultsKey(userId: string | null, filters: BrowseFilters, fit: Level[] | null = null) {
  const key: unknown[] = [userId, filters.commitment, filters.posts, filters.level, filters.search.trim(), filters.sort]
  if (fit) key.push(fit)
  return JSON.stringify(key)
}

export type LevelTier = "fit" | "rest"

// A szint nélküli régi hirdetés haladónak számít: ott illik, ahol a haladó is.
function tierCondition(fit: Level[], tier: LevelTier) {
  const list = `(${fit.join(",")})`
  const nullFits = fit.includes("halado")
  if (tier === "fit") return nullFits ? `experience_level.is.null,experience_level.in.${list}` : `experience_level.in.${list}`
  return nullFits ? `experience_level.not.in.${list}` : `experience_level.is.null,experience_level.not.in.${list}`
}

function toIlikeValue(term: string) {
  const escaped = term.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_").replace(/"/g, '\\"')
  return `"%${escaped}%"`
}

// A lekérdezés csak a még élő hirdetéseket adja, így a lapok és a darabszám is csak megjeleníthetőt számol.
function visibleByDate(todayKey: string) {
  return [
    `and(commitment.eq.egy-verseny,or(start_date.is.null,start_date.gte.${todayKey}))`,
    `and(commitment.eq.szezon,or(end_date.is.null,end_date.gte.${todayKey}))`,
    "commitment.is.null",
    "commitment.not.in.(egy-verseny,szezon)",
  ].join(",")
}

// A hajó neve, típusa vagy kikötője egyezik a keresőszóval.
async function searchBoatIds(client: SupabaseClient, search: string) {
  if (!search) return []
  const value = toIlikeValue(search)
  const { data, error } = await client.from("boats").select("id").or(`name.ilike.${value},type.ilike.${value},harbor.ilike.${value}`)
  if (error) {
    console.error("Hajó keresési hiba:", error)
    return []
  }
  return (data ?? []).map((boat) => String(boat.id))
}

// A Szabad helyek szűrői egy helyen: a lapok és a darabszámok ugyanazt a feltételt használják. commitment: a szűrőtől
// eltérő érték (a csíkok darabszámához); head: csak darabszám.
// tier: a szint szerinti két szakasz egyike (fit: a matróz szintjéhez illők).
function filteredAds(
  client: SupabaseClient,
  filters: BrowseFilters,
  boatIds: string[],
  select: string,
  options: { commitment?: string; head?: boolean; tier?: { fit: Level[]; tier: LevelTier } } = {},
) {
  const search = filters.search.trim()
  const commitment = options.commitment ?? filters.commitment
  let query = client.from("ads").select(select, { count: "exact", head: options.head ?? false }).eq("is_active", true).or(visibleByDate(budapestDateKey()))
  if (commitment !== ALL) query = query.eq("commitment", commitment)
  // A "halado" legfeljebb haladót jelent: a kezdőbarát és a szint nélküli régi hirdetés is idetartozik.
  if (filters.level === "halado") query = query.or("experience_level.is.null,experience_level.in.(kezdo,halado)")
  else if (filters.level !== ALL) query = query.eq("experience_level", filters.level)
  // A „Bármit, segítek” hirdetés bármilyen posztszűrésnél jön, mert ott bárki segíthet.
  if (filters.posts.length > 0) query = query.overlaps("positions", Array.from(new Set([...filters.posts, "mancsaft"])))
  if (search) {
    const value = toIlikeValue(search)
    const parts = [`title.ilike.${value}`, `location.ilike.${value}`, `captain_note.ilike.${value}`]
    if (boatIds.length > 0) parts.push(`boat_id.in.(${boatIds.join(",")})`)
    query = query.or(parts.join(","))
  }
  if (options.tier) query = query.or(tierCondition(options.tier.fit, options.tier.tier))
  return query
}

export type CommitmentCounts = { all: number; "egy-verseny": number; szezon: number }

// A három csík (Mind / Egy alkalom / Egész szezon) darabszáma a többi szűrő szerint; a mindenkori mire-szól szűrőt
// figyelmen kívül hagyja. Csak head-lekérdezések; hibánál null.
export async function loadCommitmentCounts(client: SupabaseClient, filters: BrowseFilters): Promise<CommitmentCounts | null> {
  const boatIds = await searchBoatIds(client, filters.search.trim())
  const count = (commitment: string) => filteredAds(client, filters, boatIds, "id", { commitment, head: true })
  const [all, single, season] = await Promise.all([count(ALL), count("egy-verseny"), count("szezon")])
  const error = all.error ?? single.error ?? season.error
  if (error) {
    console.error("Csíkok darabszámának lekérdezési hiba:", error)
    return null
  }
  return { all: all.count ?? 0, "egy-verseny": single.count ?? 0, szezon: season.count ?? 0 }
}

// A találatok száma más szűrőkkel (az üres találatnál a szűrőlazító gombokhoz). Hibánál null.
export async function loadFilteredCount(client: SupabaseClient, filters: BrowseFilters): Promise<number | null> {
  const boatIds = await searchBoatIds(client, filters.search.trim())
  const { count, error } = await filteredAds(client, filters, boatIds, "id", { head: true })
  if (error) {
    console.error("Darabszám lekérdezési hiba:", error)
    return null
  }
  return count ?? 0
}

// Elöl az egész szezonra szóló hirdetések (a „szezon” betűrendben az „egy-verseny” után jön), utánuk a legközelebbi
// alkalom; dátum nélkül és egyezésnél a legújabb hirdetés. Így az „Egész szezonra” csoport a lapokon át is elöl marad
// (lib/browse-groups).
function fetchAds(client: SupabaseClient, filters: BrowseFilters, boatIds: string[], from: number, to: number, tier?: { fit: Level[]; tier: LevelTier }) {
  const query = filteredAds(client, filters, boatIds, ADS_SELECT, { tier })
  const sorted = filters.sort === "soon"
    ? query.order("commitment", { ascending: false, nullsFirst: false }).order("start_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false })
    : query.order("created_at", { ascending: false })
  return sorted.range(from, to)
}

const LOAD_ERROR = "A hirdetések betöltése nem sikerült. Próbáld újra később."

// userId: a bejelentkezett látogató, akinek a saját hirdetését és jelentkezéseit jelöljük; vendégnél null.
// fit: a belépett matróz szintjéhez illő szintek (lib/open-listings listingLevelsFor). Ilyenkor két lépcsőben jön a
// lista: előbb az illők, utánuk a többiek; a lapok és a darabszám a kettőn átívelnek, egy lap az illők végén a többiek
// elejével telik ki. null: egy lista, szint szerinti sorrend nélkül.
export async function loadBrowsePage(client: SupabaseClient, filters: BrowseFilters, pageIndex: number, userId: string | null, fit: Level[] | null = null): Promise<BrowsePage> {
  const from = pageIndex * PAGE_SIZE
  const to = from + PAGE_SIZE - 1
  const boatIds = await searchBoatIds(client, filters.search.trim())

  if (!fit) {
    const { data, count, error } = await fetchAds(client, filters, boatIds, from, to)
    if (error) {
      console.error("Hirdetések lekérdezési hiba:", error)
      return { ok: false, message: LOAD_ERROR }
    }
    const ads = (data ?? []) as unknown as BrowseAdRow[]
    const listings = await toListingRows(client, ads, userId, null)
    if (!listings) return { ok: false, message: APPLICATIONS_ERROR }
    return { ok: true, listings, totalCount: count ?? null, hasMore: count !== null ? from + ads.length < count : ads.length === PAGE_SIZE }
  }

  // Előbb a két szakasz darabszáma, hogy tudjuk, a lap melyik szakaszba esik (a darabszámon túli tartomány hiba lenne).
  const tierOf = (tier: LevelTier) => ({ fit, tier })
  const [fitHead, restHead] = await Promise.all([
    filteredAds(client, filters, boatIds, "id", { head: true, tier: tierOf("fit") }),
    filteredAds(client, filters, boatIds, "id", { head: true, tier: tierOf("rest") }),
  ])
  const headError = fitHead.error ?? restHead.error
  if (headError) {
    console.error("Hirdetések darabszámának lekérdezési hiba:", headError)
    return { ok: false, message: LOAD_ERROR }
  }
  const fitCount = fitHead.count ?? 0
  const restCount = restHead.count ?? 0
  const range = levelTierRanges(pageIndex, fitCount, restCount)

  const [fitResult, restResult] = await Promise.all([
    range.fit ? fetchAds(client, filters, boatIds, range.fit.from, range.fit.to, tierOf("fit")) : null,
    range.rest ? fetchAds(client, filters, boatIds, range.rest.from, range.rest.to, tierOf("rest")) : null,
  ])
  const dataError = fitResult?.error ?? restResult?.error
  if (dataError) {
    console.error("Hirdetések lekérdezési hiba:", dataError)
    return { ok: false, message: LOAD_ERROR }
  }
  const fitAds = (fitResult?.data ?? []) as unknown as BrowseAdRow[]
  const restAds = (restResult?.data ?? []) as unknown as BrowseAdRow[]
  const [fitRows, restRows] = await Promise.all([toListingRows(client, fitAds, userId, true), toListingRows(client, restAds, userId, false)])
  if (!fitRows || !restRows) return { ok: false, message: APPLICATIONS_ERROR }
  const total = fitCount + restCount
  return {
    ok: true,
    listings: [...fitRows, ...restRows],
    totalCount: total,
    hasMore: from + fitAds.length + restAds.length < total,
    levelCounts: { fit: fitCount, rest: restCount },
  }
}

type Range = { from: number; to: number }

// A pageIndex-edik lap (PAGE_SIZE hirdetés) a két szakasz egymás után fűzött listájából: melyik tartomány esik az
// illők és melyik a többiek közé. null: abból a szakaszból nem kell semmi.
export function levelTierRanges(pageIndex: number, fitCount: number, restCount: number): { fit: Range | null; rest: Range | null } {
  const from = pageIndex * PAGE_SIZE
  const end = from + PAGE_SIZE
  const fitEnd = Math.min(end, fitCount)
  const fit = from < fitEnd ? { from, to: fitEnd - 1 } : null
  const restFrom = Math.max(from - fitCount, 0)
  const restEnd = Math.min(end - fitCount, restCount)
  const rest = restFrom < restEnd ? { from: restFrom, to: restEnd - 1 } : null
  return { fit, rest }
}

const APPLICATIONS_ERROR = "A hirdetések jelentkezési adatait nem sikerült betölteni. Próbáld újra később."

// A hirdetések sorai a jelentkezések számával és a látogató saját jelentkezésével; levelFit: a szakasz jelölése.
// Hibánál null.
async function toListingRows(client: SupabaseClient, ads: BrowseAdRow[], userId: string | null, levelFit: boolean | null): Promise<ListingRow[] | null> {
  const adIds = ads.map((ad) => String(ad.id))

  const activeApplications = new Map<string, number>()
  const ownApplications = new Map<string, "pending" | "accepted" | "rejected">()
  if (adIds.length > 0) {
    const [counts, own] = await Promise.all([
      client.from("public_application_counts").select("ad_id, active_application_count").in("ad_id", adIds),
      userId ? client.from("applications").select("ad_id, status").eq("user_id", userId).in("ad_id", adIds) : null,
    ])
    if (counts.error) {
      console.error("Jelentkezési darabszámok lekérdezési hiba:", counts.error)
      return null
    }
    for (const row of counts.data ?? []) activeApplications.set(String(row.ad_id), Number(row.active_application_count))
    if (own?.error) console.error("Felhasználói jelentkezések lekérdezési hiba:", own.error)
    for (const row of own?.data ?? []) ownApplications.set(String(row.ad_id), row.status === "accepted" || row.status === "rejected" ? row.status : "pending")
  }

  return ads.filter((ad) => isAdVisibleByDate(ad)).map((ad): ListingRow => {
    const boat = Array.isArray(ad.boat) ? ad.boat[0] : ad.boat
    const roles = normalizeCrewRoles(ad.positions)
    return {
      id: String(ad.id),
      isOwnListing: Boolean(userId && ad.user_id === userId),
      boatName: boat?.name ?? "Névtelen hajó",
      boatType: boat?.type?.trim() ?? "",
      harbor: boat?.harbor?.trim() ?? "",
      image: boat?.original_image_url ?? boat?.image_url ?? null,
      imageFocusX: typeof ad.image_focus_x === "number" ? ad.image_focus_x : 50,
      imageFocusY: typeof ad.image_focus_y === "number" ? ad.image_focus_y : 50,
      commitment: ad.commitment === "szezon" ? "szezon" : "egy-verseny",
      event: ad.title ?? "",
      location: ad.location ?? "",
      date: formatListingDate(ad.start_date, ad.end_date, ad.date_text ?? ""),
      startDate: ad.start_date ?? null,
      endDate: ad.end_date ?? null,
      createdAt: ad.created_at ?? null,
      roles: roles.length > 0 ? roles : ["mancsaft"],
      crewNeeded: typeof ad.crew_needed === "number" ? ad.crew_needed : null,
      level: ad.experience_level === "kezdo" || ad.experience_level === "profi" ? ad.experience_level : "halado",
      applicationStatus: ownApplications.get(String(ad.id)) ?? null,
      maxApplicants: typeof ad.max_applicants === "number" ? ad.max_applicants : null,
      activeApplicationCount: activeApplications.get(String(ad.id)) ?? 0,
      levelFit,
    }
  })
}
