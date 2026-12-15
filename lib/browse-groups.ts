import { ALL, type BrowseFilters, type LevelCounts, type ListingRow, type SortMode } from "@/lib/browse-listings"
import { budapestDateKey, daysBetween } from "@/lib/event-format"
import { formatShortDay } from "@/lib/open-listings"

// A Szabad helyek csoportjai. „Legközelebbi esemény” rendezésnél elöl az „Egész szezonra” csoport (a szezon vége
// szerint), utána hónapok a kezdőnap szerint; „Legújabb” rendezésnél egy csoport, a feladás ideje szerint. A
// szerver és a böngésző ugyanazt adja: a dátumok naptári napok, a „ma” a budapesti nap.

export type ListingGroup = {
  key: string
  // Kis kezdőbetűs felirat, a fejléc nagybetűsen mutatja: „egész szezonra”, „május”, „2028. január”.
  label: string
  // Csak akkor szám, ha a csoport minden hirdetése betöltődött; ha a következő lapon folytatódik, null.
  count: number | null
  items: ListingRow[]
}

const MONTH_NAMES = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"]
const MONTH_KEY = /^(\d{4})-(\d{2})/

function monthOf(dateKey: string | null, thisYear: number) {
  const match = dateKey ? MONTH_KEY.exec(dateKey) : null
  const month = match ? Number(match[2]) : 0
  if (!match || month < 1 || month > 12) return null
  const year = Number(match[1])
  return { key: match[0], label: year === thisYear ? MONTH_NAMES[month - 1] : `${year}. ${MONTH_NAMES[month - 1]}` }
}

export function groupListings(listings: ListingRow[], { sort, hasMore, now = new Date() }: { sort: SortMode; hasMore: boolean; now?: Date }): ListingGroup[] {
  if (listings.length === 0) return []
  if (sort === "newest") return [{ key: "newest", label: "legújabb hirdetések", count: null, items: listings }]

  const thisYear = Number(budapestDateKey(now).slice(0, 4))
  const season: ListingRow[] = []
  const months = new Map<string, { label: string; items: ListingRow[] }>()
  const undated: ListingRow[] = []
  for (const listing of listings) {
    if (listing.commitment === "szezon") {
      season.push(listing)
      continue
    }
    const month = monthOf(listing.startDate, thisYear)
    if (!month) {
      undated.push(listing)
      continue
    }
    const group = months.get(month.key) ?? { label: month.label, items: [] }
    group.items.push(listing)
    months.set(month.key, group)
  }

  // A szezon vége szerint, vég nélkül hátul; egyezésnél marad a lekérdezés sorrendje.
  const seasonEnd = (listing: ListingRow) => listing.endDate ?? "9999"
  const seasonSorted = season.map((item, index) => ({ item, index })).sort((a, b) => seasonEnd(a.item).localeCompare(seasonEnd(b.item)) || a.index - b.index).map(({ item }) => item)

  const groups: Omit<ListingGroup, "count">[] = []
  if (seasonSorted.length > 0) groups.push({ key: "season", label: "egész szezonra", items: seasonSorted })
  for (const [key, group] of [...months.entries()].sort(([a], [b]) => a.localeCompare(b))) groups.push({ key, ...group })
  if (undated.length > 0) groups.push({ key: "undated", label: "időpont nélkül", items: undated })

  // A további lapok csak az utolsó csoportot folytathatják.
  return groups.map((group, index) => ({ ...group, count: !hasMore || index < groups.length - 1 ? group.items.length : null }))
}

export type LevelSection = {
  key: "fit" | "rest"
  // Kis kezdőbetűs felirat, a fejléc nagybetűsen mutatja.
  label: string
  // A szakasz összes hirdetése, a még be nem töltöttekkel együtt.
  count: number
  note: string | null
  groups: ListingGroup[]
}

// A belépett matróz két szakasza: elöl a szintjéhez illők, utánuk a tapasztaltabb legénységet keresők, mindkettőben a
// fenti csoportokkal. Csak akkor van szakasz, ha van nem illő hirdetés; különben null, és marad az egy lista. A
// lekérdezés az illőket hozza előbb (lib/browse-listings), így a második szakasz csak az első után kezdődik.
export function levelSections(
  listings: ListingRow[],
  { sort, hasMore, levelCounts, now = new Date() }: { sort: SortMode; hasMore: boolean; levelCounts: LevelCounts | null | undefined; now?: Date },
): LevelSection[] | null {
  if (!levelCounts || levelCounts.rest === 0) return null
  const fit = listings.filter((listing) => listing.levelFit !== false)
  const rest = listings.filter((listing) => listing.levelFit === false)
  const sections: LevelSection[] = []
  if (fit.length > 0) {
    // Az illők a következő lapon csak akkor folytatódhatnak, ha a többiekből még semmi sem jött.
    const fitHasMore = hasMore && rest.length === 0
    sections.push({ key: "fit", label: "neked illik", count: levelCounts.fit, note: null, groups: groupListings(fit, { sort, hasMore: fitHasMore, now }) })
  }
  if (rest.length > 0) {
    sections.push({
      key: "rest",
      label: "tapasztaltabb legénységet keresnek",
      count: levelCounts.rest,
      note: "Jelentkezhetsz, a kapitány dönt.",
      groups: groupListings(rest, { sort, hasMore, now }),
    })
  }
  return sections
}

// A feladás ideje a „Legújabb” rendezésnél: „Ma”, „Tegnap”, „3 napja”, egy hét után „dec. 2.”.
export function postedLabel(createdAt: string | null, now = new Date()) {
  if (!createdAt) return null
  const created = new Date(createdAt)
  if (Number.isNaN(created.getTime())) return null
  const createdKey = budapestDateKey(created)
  const days = daysBetween(createdKey, budapestDateKey(now))
  if (days <= 0) return "Ma"
  if (days === 1) return "Tegnap"
  if (days < 7) return `${days} napja`
  return formatShortDay(createdKey, now)
}

// Szezonon kívül (október–március) a lista mellé odaírjuk, hogy a szezon áprilisban indul.
export function isOffSeason(now = new Date()) {
  const month = Number(budapestDateKey(now).slice(5, 7))
  return month >= 10 || month <= 3
}

export type RelaxOption = { key: string; label: string; patch: Partial<BrowseFilters> }

// Üres találatnál ezek a szűrők hagyhatók el egyenként, ebben a sorrendben. A felület legfeljebb az első kettő
// darabszámát kérdezi le.
export function relaxOptions(filters: BrowseFilters): RelaxOption[] {
  const options: RelaxOption[] = []
  if (filters.level !== ALL) options.push({ key: "level", label: filters.level === "kezdo" ? "Kezdőbarát nélkül" : "Szint nélkül", patch: { level: ALL } })
  if (filters.posts.length > 0) options.push({ key: "posts", label: "Bármely poszt", patch: { posts: [] } })
  if (filters.commitment !== ALL) options.push({ key: "commitment", label: filters.commitment === "szezon" ? "Egy alkalomra is" : "Egész szezonra is", patch: { commitment: ALL } })
  if (filters.search.trim()) options.push({ key: "search", label: "Keresés nélkül", patch: { search: "" } })
  return options
}

// A Szűrők gombon látszó szám: a Mire szól?, a posztok és a szint; a keresés a gomb mellett látszik, a rendezés nem szűr.
export function activeFilterCount(filters: BrowseFilters) {
  return Number(filters.commitment !== ALL) + Number(filters.posts.length > 0) + Number(filters.level !== ALL)
}
