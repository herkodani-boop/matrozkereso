import { describe, expect, it } from "vitest"
import { activeFilterCount, groupListings, isOffSeason, levelSections, postedLabel, relaxOptions } from "@/lib/browse-groups"
import type { BrowseFilters, ListingRow } from "@/lib/browse-listings"

const NOW = new Date("2027-03-10T10:00:00Z")

const row = (id: string, patch: Partial<ListingRow> = {}): ListingRow => ({
  id, isOwnListing: false, boatName: "Szellő", boatType: "", harbor: "", image: null, imageFocusX: 50, imageFocusY: 50,
  commitment: "egy-verseny", event: id, location: "", date: "", startDate: null, endDate: null, createdAt: null,
  roles: ["mancsaft"], crewNeeded: null, level: "kezdo", applicationStatus: null, maxApplicants: null, activeApplicationCount: 0,
  ...patch,
})

const filters = (patch: Partial<BrowseFilters> = {}): BrowseFilters => ({ commitment: "osszes", posts: [], level: "osszes", search: "", sort: "soon", ...patch })

describe("groupListings", () => {
  it("elöl a szezon a vége szerint, utána a hónapok, más év évszámmal, végül az időpont nélküliek", () => {
    const groups = groupListings(
      [
        row("s-late", { commitment: "szezon", startDate: "2027-04-01", endDate: "2027-10-15" }),
        row("s-early", { commitment: "szezon", startDate: "2027-04-17", endDate: "2027-09-30" }),
        row("may", { startDate: "2027-05-08" }),
        row("jun", { startDate: "2027-06-05", endDate: "2027-06-06" }),
        row("jan", { startDate: "2028-01-15" }),
        row("old"),
      ],
      { sort: "soon", hasMore: false, now: NOW },
    )
    expect(groups.map((group) => [group.label, group.count])).toEqual([
      ["egész szezonra", 2],
      ["május", 1],
      ["június", 1],
      ["2028. január", 1],
      ["időpont nélkül", 1],
    ])
    expect(groups[0].items.map((item) => item.id)).toEqual(["s-early", "s-late"])
  })

  it("ha van még lap, az utolsó csoport nem kap számot", () => {
    const groups = groupListings([row("a", { startDate: "2027-05-08" }), row("b", { startDate: "2027-06-01" })], { sort: "soon", hasMore: true, now: NOW })
    expect(groups.map((group) => group.count)).toEqual([1, null])
  })

  it("Legújabb rendezésnél egy csoport, szám nélkül", () => {
    const groups = groupListings([row("a", { startDate: "2027-06-01" }), row("b", { commitment: "szezon" })], { sort: "newest", hasMore: false, now: NOW })
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ label: "legújabb hirdetések", count: null })
    expect(groups[0].items.map((item) => item.id)).toEqual(["a", "b"])
  })

  it("üres listánál nincs csoport", () => {
    expect(groupListings([], { sort: "soon", hasMore: false })).toEqual([])
  })
})

describe("postedLabel", () => {
  it("ma, tegnap, napja, egy hét után dátum, a budapesti nap szerint", () => {
    expect(postedLabel("2027-03-10T08:00:00Z", NOW)).toBe("Ma")
    // Budapesten már március 10. van (00:30).
    expect(postedLabel("2027-03-09T23:30:00Z", NOW)).toBe("Ma")
    expect(postedLabel("2027-03-09T12:00:00Z", NOW)).toBe("Tegnap")
    expect(postedLabel("2027-03-07T12:00:00Z", NOW)).toBe("3 napja")
    expect(postedLabel("2027-03-02T12:00:00Z", NOW)).toBe("márc. 2.")
    expect(postedLabel("2026-12-02T12:00:00Z", NOW)).toBe("2026. dec. 2.")
    expect(postedLabel(null, NOW)).toBeNull()
    expect(postedLabel("nem dátum", NOW)).toBeNull()
  })
})

describe("relaxOptions és activeFilterCount", () => {
  it("a szint, a poszt, a mire szól és a keresés hagyható el, ebben a sorrendben", () => {
    const all = filters({ level: "kezdo", posts: ["taktikus"], commitment: "szezon", search: "Szellő" })
    expect(relaxOptions(all).map((option) => option.label)).toEqual(["Kezdőbarát nélkül", "Bármely poszt", "Egy alkalomra is", "Keresés nélkül"])
    expect(relaxOptions(filters())).toEqual([])
  })

  it("a Szűrők gomb száma nem számolja a keresést és a rendezést", () => {
    expect(activeFilterCount(filters({ level: "kezdo", posts: ["a", "b"], search: "x", sort: "newest" }))).toBe(2)
    expect(activeFilterCount(filters())).toBe(0)
  })
})

describe("isOffSeason", () => {
  it("októbertől márciusig szezonon kívül", () => {
    expect(isOffSeason(new Date("2027-03-31T12:00:00Z"))).toBe(true)
    expect(isOffSeason(new Date("2027-04-01T12:00:00Z"))).toBe(false)
    expect(isOffSeason(new Date("2027-10-01T12:00:00Z"))).toBe(true)
  })
})

describe("levelSections", () => {
  const fit = (id: string, startDate: string) => row(id, { startDate, levelFit: true })
  const rest = (id: string, startDate: string) => row(id, { startDate, level: "halado", levelFit: false })

  it("nincs szakasz, ha nincs nem illő hirdetés vagy nincs szint", () => {
    expect(levelSections([fit("a", "2027-05-08")], { sort: "soon", hasMore: false, levelCounts: { fit: 1, rest: 0 }, now: NOW })).toBeNull()
    expect(levelSections([row("a")], { sort: "soon", hasMore: false, levelCounts: null, now: NOW })).toBeNull()
  })

  it("két szakasz a teljes darabszámmal, mindkettőben a hónapcsoportokkal", () => {
    const sections = levelSections([fit("a", "2027-05-08"), fit("b", "2027-06-01"), rest("c", "2027-05-20")], {
      sort: "soon", hasMore: true, levelCounts: { fit: 2, rest: 9 }, now: NOW,
    })
    expect(sections?.map((section) => [section.label, section.count, section.note])).toEqual([
      ["neked illik", 2, null],
      ["tapasztaltabb legénységet keresnek", 9, "Jelentkezhetsz, a kapitány dönt."],
    ])
    // Az illők teljesek, így minden csoportjuk kap számot; a többiek utolsó csoportja a következő lapon folytatódhat.
    expect(sections?.[0].groups.map((group) => [group.label, group.count])).toEqual([["május", 1], ["június", 1]])
    expect(sections?.[1].groups.map((group) => [group.label, group.count])).toEqual([["május", null]])
  })

  it("amíg csak illők jöttek, a második szakasz még nem látszik, és az illők utolsó csoportja folytatódhat", () => {
    const sections = levelSections([fit("a", "2027-05-08")], { sort: "soon", hasMore: true, levelCounts: { fit: 30, rest: 4 }, now: NOW })
    expect(sections?.map((section) => section.key)).toEqual(["fit"])
    expect(sections?.[0].groups[0].count).toBeNull()
  })

  it("ha egy illő sincs, csak a második szakasz látszik", () => {
    const sections = levelSections([rest("c", "2027-05-20")], { sort: "soon", hasMore: false, levelCounts: { fit: 0, rest: 1 }, now: NOW })
    expect(sections?.map((section) => section.key)).toEqual(["rest"])
  })
})
