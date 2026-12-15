import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase", () => ({ supabase: {} }))

import { loadBrowsePage, loadCommitmentCounts, readBrowseFilters, type BrowseFilters } from "@/lib/browse-listings"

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
