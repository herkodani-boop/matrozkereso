import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it } from "vitest"
import { listingLevelsFor, loadOpenListings, sortForLevel } from "@/lib/open-listings"
import type { Level } from "@/lib/profile-completion"

// Egy láncolható Supabase-lekérdezés utánzata: feljegyzi a szűrőket, és a megadott hirdetésekkel tér vissza.
function fakeClient(ads: Record<string, unknown>[]) {
  const calls: string[] = []
  const query: Record<string, unknown> = {}
  for (const method of ["select", "eq", "neq", "in", "or", "order", "limit"]) {
    query[method] = (...args: unknown[]) => {
      if (!["select", "order", "limit"].includes(method)) calls.push(`${method} ${args.map((arg) => JSON.stringify(arg)).join(" ")}`)
      return query
    }
  }
  query.then = (resolve: (value: unknown) => void) => resolve({ data: ads, error: null })
  return { calls, client: { from: () => query } as unknown as SupabaseClient }
}

const ad = (id: string, level: string | null) => ({
  id,
  user_id: "kapitany",
  boat_id: `hajo-${id}`,
  title: `Hirdetés ${id}`,
  location: "Balatonfüred",
  date_text: "",
  positions: [],
  crew_needed: 2,
  experience_level: level,
  commitment: "egy-verseny",
  start_date: "2099-05-08",
  end_date: null,
  boat: { name: "Sirocco", type: "Bavaria 34", image_url: null, original_image_url: null },
})

describe("listingLevelsFor", () => {
  it("a matróz a saját szintjéig kap ajánlatot", () => {
    expect(listingLevelsFor("kezdo")).toEqual(["kezdo"])
    expect(listingLevelsFor("halado")).toEqual(["kezdo", "halado"])
    expect(listingLevelsFor("profi")).toBeNull()
    expect(listingLevelsFor(null)).toBeNull()
  })
})

describe("sortForLevel", () => {
  const items = (levels: Level[]) => levels.map((level, index) => ({ id: String(index), level }))

  it("elöl a saját szint, utána az egyre kevésbé illők, egy szinten belül a beérkezés sorrendje", () => {
    const sorted = sortForLevel(items(["kezdo", "halado", "profi", "kezdo", "halado"]), "profi")
    expect(sorted.map((item) => `${item.level}${item.id}`)).toEqual(["profi2", "halado1", "halado4", "kezdo0", "kezdo3"])
    expect(sortForLevel(items(["kezdo", "halado"]), "halado").map((item) => item.level)).toEqual(["halado", "kezdo"])
  })

  it("szint nélkül nem rendez át", () => {
    const list = items(["kezdo", "profi", "halado"])
    expect(sortForLevel(list, null)).toBe(list)
  })
})

describe("loadOpenListings", () => {
  it("kezdőnek csak a kezdőbarát hirdetéseket kéri le", async () => {
    const { calls, client } = fakeClient([ad("1", "kezdo")])
    await loadOpenListings(client, { userId: null, level: "kezdo" })
    expect(calls).toContain('in "experience_level" ["kezdo"]')
  })

  it("haladónak a haladó és a kezdőbarát hirdetéseket kéri, a szint nélküli régieket is, elöl a haladókkal", async () => {
    const { calls, client } = fakeClient([ad("1", "kezdo"), ad("2", null), ad("3", "halado")])
    const listings = await loadOpenListings(client, { userId: null, level: "halado" })
    expect(calls).toContain('or "experience_level.is.null,experience_level.in.(kezdo,halado)"')
    expect(listings?.map((listing) => `${listing.id}:${listing.level}`)).toEqual(["2:halado", "3:halado", "1:kezdo"])
  })

  it("profinak és szint nélkül nem szűr a szintre", async () => {
    for (const level of ["profi", null] as const) {
      const { calls, client } = fakeClient([ad("1", "kezdo"), ad("2", "profi")])
      const listings = await loadOpenListings(client, { userId: null, level })
      expect(calls.some((call) => call.includes("experience_level"))).toBe(false)
      expect(listings).toHaveLength(2)
    }
  })
})
