import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase", () => ({ supabase: {} }))

import { levelTierRanges, loadBrowsePage, loadCommitmentCounts, readBrowseFilters, type BrowseFilters } from "@/lib/browse-listings"

type Call = { table: string; method: string; args: unknown[] }

// Láncolható Supabase-lekérdezés utánzata: feljegyzi a hívásokat; a hirdetéseket és a hajók azonosítóit a táblák szerint adja.
function fakeClient({ ads = [] as Record<string, unknown>[], boats = [] as { id: string }[], count = 7 } = {}) {
  const calls: Call[] = []
  const client = {
    from(table: string) {
      const query: Record<string, unknown> = {}
      for (const method of ["select", "eq", "in", "or", "overlaps", "order", "range", "neq"]) {
        query[method] = (...args: unknown[]) => {
          calls.push({ table, method, args })
          return query
        }
      }
      query.then = (resolve: (value: unknown) => void) => {
        const head = calls.some((call) => call.table === table && call.method === "select" && (call.args[1] as { head?: boolean } | undefined)?.head)
        resolve(table === "boats" ? { data: boats, error: null } : table === "ads" ? { data: head ? null : ads, count, error: null } : { data: [], error: null })
      }
      return query
    },
  } as unknown as SupabaseClient
  return { calls, client }
}

const filters = (patch: Partial<BrowseFilters> = {}): BrowseFilters => ({ commitment: "osszes", posts: [], level: "osszes", search: "", sort: "soon", ...patch })
const adCalls = (calls: Call[], method: string) => calls.filter((call) => call.table === "ads" && call.method === method)

describe("loadBrowsePage szűrők", () => {
  it("a posztszűrés a „Bármit, segítek” hirdetést is hozza", async () => {
    const { calls, client } = fakeClient()
    await loadBrowsePage(client, filters({ posts: ["kormanyos", "mast"] }), 0, null)
    expect(adCalls(calls, "overlaps")[0].args).toEqual(["positions", ["kormanyos", "mast", "mancsaft"]])
  })

  it("poszt nélkül nincs posztszűrés", async () => {
    const { calls, client } = fakeClient()
    await loadBrowsePage(client, filters(), 0, null)
    expect(adCalls(calls, "overlaps")).toHaveLength(0)
  })

  it("a level=halado legfeljebb haladót jelent, a szint nélküli régi hirdetéssel", async () => {
    const { calls, client } = fakeClient()
    await loadBrowsePage(client, filters({ level: "halado" }), 0, null)
    expect(adCalls(calls, "or").map((call) => call.args[0])).toContain("experience_level.is.null,experience_level.in.(kezdo,halado)")
    expect(adCalls(calls, "eq").some((call) => call.args[0] === "experience_level")).toBe(false)
  })

  it("a level=kezdo továbbra is csak a kezdőbarát hirdetés", async () => {
    const { calls, client } = fakeClient()
    await loadBrowsePage(client, filters({ level: "kezdo" }), 0, null)
    expect(adCalls(calls, "eq").some((call) => call.args[0] === "experience_level" && call.args[1] === "kezdo")).toBe(true)
  })

  it("a keresés a hajó nevében, típusában és kikötőjében is keres, és a találatot a hirdetéshez köti", async () => {
    const { calls, client } = fakeClient({ boats: [{ id: "b1" }, { id: "b2" }] })
    await loadBrowsePage(client, filters({ search: "Bavaria" }), 0, null)
    const boatOr = calls.find((call) => call.table === "boats" && call.method === "or")
    expect(boatOr?.args[0]).toBe('name.ilike."%Bavaria%",type.ilike."%Bavaria%",harbor.ilike."%Bavaria%"')
    expect(adCalls(calls, "or").map((call) => String(call.args[0])).some((value) => value.includes("boat_id.in.(b1,b2)"))).toBe(true)
  })

  it("a keresőszó különleges jeleit megvédi", async () => {
    const { calls, client } = fakeClient()
    await loadBrowsePage(client, filters({ search: "50%_x" }), 0, null)
    expect(calls.find((call) => call.table === "boats" && call.method === "or")?.args[0]).toContain('"%50\\%\\_x%"')
  })

  it("az új mezőket és az olvasható dátumot is kitölti", async () => {
    const ad = {
      id: "a1", user_id: "u", title: "Kékszalag", date_text: "2099. 05. 08.", location: "Füred", positions: ["kormanyos"], crew_needed: 2,
      commitment: "egy-verseny", experience_level: "kezdo", start_date: "2099-05-08", end_date: "2099-05-10", max_applicants: null,
      created_at: "2026-12-01T10:00:00Z", image_focus_x: null, image_focus_y: null,
      boat: { id: "b", name: "Sirocco", type: " Bavaria 34 ", harbor: "Balatonfüred", image_url: null, original_image_url: null },
    }
    const { client } = fakeClient({ ads: [ad] })
    const page = await loadBrowsePage(client, filters(), 0, null)
    expect(page.ok).toBe(true)
    if (!page.ok) return
    expect(page.listings[0]).toMatchObject({
      boatType: "Bavaria 34", harbor: "Balatonfüred", startDate: "2099-05-08", endDate: "2099-05-10", createdAt: "2026-12-01T10:00:00Z", date: "2099. máj. 8–10.",
    })
  })

  it("dátum nélkül a kapitány szövegét mutatja", async () => {
    const ad = { id: "a2", user_id: "u", title: "Szezon", date_text: "Egész szezon", commitment: "szezon", start_date: null, end_date: null, boat: null }
    const { client } = fakeClient({ ads: [ad] })
    const page = await loadBrowsePage(client, filters(), 0, null)
    if (!page.ok) throw new Error("hiba")
    expect(page.listings[0]).toMatchObject({ date: "Egész szezon", startDate: null, boatType: "", harbor: "" })
  })
})

function failingQuery() {
  const query: Record<string, unknown> = {}
  for (const method of ["select", "eq", "or", "overlaps"]) query[method] = () => query
  query.then = (resolve: (value: unknown) => void) => resolve({ count: null, error: { message: "x" } })
  return query
}

describe("loadCommitmentCounts", () => {
  it("három head-lekérdezés, a mire-szól szűrő nélkül, a többi szűrővel", async () => {
    const { calls, client } = fakeClient({ count: 5 })
    const counts = await loadCommitmentCounts(client, filters({ commitment: "szezon", level: "kezdo", posts: ["mast"] }))
    expect(counts).toEqual({ all: 5, "egy-verseny": 5, szezon: 5 })
    const selects = adCalls(calls, "select")
    expect(selects).toHaveLength(3)
    expect(selects.every((call) => (call.args[1] as { head: boolean }).head)).toBe(true)
    const commitmentEq = adCalls(calls, "eq").filter((call) => call.args[0] === "commitment").map((call) => call.args[1]).sort()
    expect(commitmentEq).toEqual(["egy-verseny", "szezon"])
    expect(adCalls(calls, "eq").filter((call) => call.args[0] === "experience_level")).toHaveLength(3)
    expect(adCalls(calls, "overlaps")).toHaveLength(3)
  })

  it("hibánál null", async () => {
    const failing = { from: () => failingQuery() } as unknown as SupabaseClient
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    expect(await loadCommitmentCounts(failing, filters())).toBeNull()
    spy.mockRestore()
  })
})

describe("readBrowseFilters", () => {
  it("a régi URL-ek változatlanul működnek", () => {
    const read = readBrowseFilters(new URLSearchParams("commitment=szezon&post=mast,xyz&level=halado&q=Bav&sort=newest"))
    expect(read).toEqual({ commitment: "szezon", posts: ["mast"], level: "halado", search: "Bav", sort: "newest" })
  })
})

describe("levelTierRanges", () => {
  it("az első lap az illőkkel kezdődik, és a többiek elejével telik ki", () => {
    expect(levelTierRanges(0, 10, 30)).toEqual({ fit: { from: 0, to: 9 }, rest: { from: 0, to: 13 } })
  })

  it("a következő lap a többiek közt ott folytatja, ahol az előző abbahagyta", () => {
    expect(levelTierRanges(1, 10, 30)).toEqual({ fit: null, rest: { from: 14, to: 29 } })
  })

  it("sok illőnél az első lap csak illőt hoz, a második átível", () => {
    expect(levelTierRanges(0, 30, 5)).toEqual({ fit: { from: 0, to: 23 }, rest: null })
    expect(levelTierRanges(1, 30, 5)).toEqual({ fit: { from: 24, to: 29 }, rest: { from: 0, to: 4 } })
  })

  it("üres szakaszból nem kér semmit, a lista végén túl sem", () => {
    expect(levelTierRanges(0, 0, 3)).toEqual({ fit: null, rest: { from: 0, to: 2 } })
    expect(levelTierRanges(0, 3, 0)).toEqual({ fit: { from: 0, to: 2 }, rest: null })
    expect(levelTierRanges(2, 10, 10)).toEqual({ fit: null, rest: null })
  })
})

// Lekérdezésenként külön állapot: a szakaszt az or-feltétel, a fejet a select dönti el.
function tieredClient({ fitCount, restCount }: { fitCount: number; restCount: number }) {
  const dataCalls: { tier: string; range: [number, number] }[] = []
  const ad = (id: string, level: string) => ({ id, user_id: "x", title: id, commitment: "egy-verseny", experience_level: level, start_date: "2099-05-08", boat: null })
  const client = {
    from(table: string) {
      const state = { head: false, tier: "", range: [0, 0] as [number, number] }
      const query: Record<string, unknown> = {}
      for (const method of ["select", "eq", "in", "or", "overlaps", "order", "range", "neq"]) {
        query[method] = (...args: unknown[]) => {
          if (method === "select") state.head = Boolean((args[1] as { head?: boolean } | undefined)?.head)
          if (method === "or" && String(args[0]).startsWith("experience_level")) state.tier = String(args[0]).includes("not.in") ? "rest" : "fit"
          if (method === "range") state.range = args as [number, number]
          return query
        }
      }
      query.then = (resolve: (value: unknown) => void) => {
        if (table !== "ads") return resolve({ data: [], error: null })
        const count = state.tier === "rest" ? restCount : fitCount
        if (state.head) return resolve({ data: null, count, error: null })
        dataCalls.push({ tier: state.tier, range: state.range })
        const [from, to] = state.range
        const rows = Array.from({ length: to - from + 1 }, (_, i) => ad(`${state.tier}${from + i}`, state.tier === "rest" ? "halado" : "kezdo"))
        resolve({ data: rows, count, error: null })
      }
      return query
    },
  } as unknown as SupabaseClient
  return { client, dataCalls }
}

describe("loadBrowsePage szint szerint", () => {
  it("kezdőnek előbb a kezdőbarátok, utánuk a többiek; a darabszám a kettő összege", async () => {
    const { client, dataCalls } = tieredClient({ fitCount: 3, restCount: 30 })
    const page = await loadBrowsePage(client, filters(), 0, "u1", ["kezdo"])
    if (!page.ok) throw new Error("hiba")
    expect(page.totalCount).toBe(33)
    expect(page.levelCounts).toEqual({ fit: 3, rest: 30 })
    expect(page.hasMore).toBe(true)
    expect(page.listings).toHaveLength(24)
    expect(page.listings.slice(0, 3).every((listing) => listing.levelFit === true)).toBe(true)
    expect(page.listings.slice(3).every((listing) => listing.levelFit === false)).toBe(true)
    expect(dataCalls).toEqual([{ tier: "fit", range: [0, 2] }, { tier: "rest", range: [0, 20] }])
  })

  it("a második lap a többiek közt folytatja, és a végén nincs több", async () => {
    const { client, dataCalls } = tieredClient({ fitCount: 3, restCount: 30 })
    const page = await loadBrowsePage(client, filters(), 1, "u1", ["kezdo"])
    if (!page.ok) throw new Error("hiba")
    expect(dataCalls).toEqual([{ tier: "rest", range: [21, 29] }])
    expect(page.listings).toHaveLength(9)
    expect(page.hasMore).toBe(false)
  })

  it("kezdőnél a szint nélküli régi hirdetés a többiek közé kerül, haladónál az illők közé", async () => {
    const { calls, client } = fakeClient()
    await loadBrowsePage(client, filters(), 0, "u1", ["kezdo"])
    const kezdo = adCalls(calls, "or").map((call) => String(call.args[0])).filter((value) => value.startsWith("experience_level"))
    expect(kezdo).toContain("experience_level.in.(kezdo)")
    expect(kezdo).toContain("experience_level.is.null,experience_level.not.in.(kezdo)")

    const second = fakeClient()
    await loadBrowsePage(second.client, filters(), 0, "u1", ["kezdo", "halado"])
    const halado = adCalls(second.calls, "or").map((call) => String(call.args[0])).filter((value) => value.startsWith("experience_level"))
    expect(halado).toContain("experience_level.is.null,experience_level.in.(kezdo,halado)")
    expect(halado).toContain("experience_level.not.in.(kezdo,halado)")
  })

  it("szint nélkül (vendég, kapitány, profi) nincs szakasz", async () => {
    const { client } = fakeClient()
    const page = await loadBrowsePage(client, filters(), 0, null)
    if (!page.ok) throw new Error("hiba")
    expect(page.levelCounts).toBeUndefined()
  })
})
