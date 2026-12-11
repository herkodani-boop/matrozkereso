// @vitest-environment node
import type { SupabaseClient } from "@supabase/supabase-js"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GET } from "@/app/api/race-calendar/route"
import { parseRaceCalendarHtml } from "@/lib/race-calendar"
import { isPlausible, syncRaceCalendars, type SavedRaceCalendar } from "@/lib/race-calendar-store"

// A hunsail.hu oldalát utánozza, a megadott számú versennyel.
function calendarHtml(count: number, year = 2027) {
  const events = Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    slug: `verseny-${index + 1}`,
    title: `Verseny ${index + 1}`,
    start_ms: Date.UTC(year, 4, 1 + (index % 28), 10),
    end_ms: Date.UTC(year, 4, 1 + (index % 28), 10),
    location: "Balatonfüred",
    category: 4,
    eventMeta: { host: "Próba Egylet", homepage: "", boatClasses: [] },
  }))
  const payload = `27:["$","$L2b",null,{"year":${year},"events":${JSON.stringify(events)}}]`
  return `<script>self.__next_f.push([1,${JSON.stringify(payload)}])</script>`
}

const saved = (count: number, fetchedAt: string): SavedRaceCalendar => ({ fetchedAt, races: parseRaceCalendarHtml(calendarHtml(count)) })

type Reply = () => Response
const races = (count: number, year = 2027): Reply => () => new Response(calendarHtml(count, year))
const status = (code: number): Reply => () => new Response("", { status: code })
const offline: Reply = () => {
  throw new TypeError("fetch failed")
}

// A hunsail.hu évenkénti válasza; visszaadja a lekért címeket.
function stubHunsail(replies: Record<number, Reply>) {
  const calls: string[] = []
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL) => {
    calls.push(String(url))
    const reply = replies[Number(new URL(String(url)).searchParams.get("ev"))]
    if (!reply) throw new Error(`váratlan kérés: ${url}`)
    return reply()
  }))
  return calls
}

const notFound = () => Object.assign(new Error("Object not found"), { status: 400, statusCode: "404" })

function fakeStorage(files: Record<string, SavedRaceCalendar> = {}, { readError }: { readError?: string } = {}) {
  const uploads = new Map<string, SavedRaceCalendar>()
  const bucket = {
    download: async (path: string) => {
      if (readError) return { data: null, error: Object.assign(new Error(readError), { status: 503, statusCode: "503" }) }
      return files[path] ? { data: new Blob([JSON.stringify(files[path])]), error: null } : { data: null, error: notFound() }
    },
    upload: async (path: string, body: Buffer) => {
      uploads.set(path, JSON.parse(body.toString()) as SavedRaceCalendar)
      return { data: { path }, error: null }
    },
  }
  const client = { storage: { createBucket: async () => ({ data: null, error: { message: "The resource already exists" } }), from: () => bucket } }
  return { client: client as unknown as SupabaseClient, uploads }
}

const storage = vi.hoisted(() => ({ files: {} as Record<string, SavedRaceCalendar> }))
vi.mock("@/lib/api-request", () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({
        download: async (path: string) =>
          storage.files[path]
            ? { data: new Blob([JSON.stringify(storage.files[path])]), error: null }
            : { data: null, error: Object.assign(new Error("Object not found"), { statusCode: "404" }) },
      }),
    },
  }),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe("isPlausible", () => {
  const list = (count: number) => parseRaceCalendarHtml(calendarHtml(count))

  it("az előző jó példány felénél kevesebb versenyt nem hisz el", () => {
    const previous = saved(176, "2026-12-10T16:05:00.000Z")
    expect(isPlausible(list(176), previous)).toBe(true)
    expect(isPlausible(list(88), previous)).toBe(true)
    expect(isPlausible(list(87), previous)).toBe(false)
    expect(isPlausible([], previous)).toBe(false)
  })

  it("előző példány nélkül az üres naptár is jó, mert a jövő évi sokáig üres", () => {
    expect(isPlausible([], null)).toBe(true)
    expect(isPlausible(list(3), undefined)).toBe(true)
  })
})

describe("syncRaceCalendars", () => {
  const now = new Date("2026-12-11T16:05:00.000Z")

  it("elmenti a hihető letöltést, évenként egy fájlba", async () => {
    stubHunsail({ 2026: races(40, 2026), 2027: races(176) })
    const { client, uploads } = fakeStorage()

    expect(await syncRaceCalendars(client, 2026, now)).toEqual({ counts: { 2026: 40, 2027: 176 }, warnings: [] })
    expect([...uploads.keys()].sort()).toEqual(["2026.json", "2027.json"])
    expect(uploads.get("2027.json")?.fetchedAt).toBe("2026-12-11T16:05:00.000Z")
    expect(uploads.get("2027.json")?.races).toHaveLength(176)
  })

  it("a gyanúsan kevés versenyt nem menti el, és szól", async () => {
    stubHunsail({ 2026: races(40, 2026), 2027: races(12) })
    const { client, uploads } = fakeStorage({ "2027.json": saved(176, "2026-12-10T16:05:00.000Z") })

    const result = await syncRaceCalendars(client, 2026, now)
    expect(result.counts).toEqual({ 2026: 40, 2027: 12 })
    expect(uploads.has("2027.json")).toBe(false)
    expect(result.warnings).toEqual([
      "A 2027. évi versenynaptár gyanúsan kevés versenyt hozott: 12, az előző jó példányban 176 volt. Lehet, hogy átalakult a https://hunsail.hu/versenynaptar oldal. A kapitányok addig a mentett példányt látják (december 10., 176 verseny).",
    ])
  })

  it("ha a letöltés nem sikerül, megírja, mit látnak addig a kapitányok", async () => {
    stubHunsail({ 2026: status(503), 2027: offline })
    const { client, uploads } = fakeStorage({ "2027.json": saved(176, "2026-12-10T16:05:00.000Z") })

    const result = await syncRaceCalendars(client, 2026, now)
    expect(result.counts).toEqual({ 2026: null, 2027: null })
    expect(uploads.size).toBe(0)
    expect(result.warnings).toEqual([
      "A 2026. évi versenynaptár letöltése nem sikerült (HTTP 503). A kapitányok addig nem látják ezt az évet.",
      "A 2027. évi versenynaptár letöltése nem sikerült (fetch failed). A kapitányok addig a mentett példányt látják (december 10., 176 verseny).",
    ])
  })

  it("mentett példány nélkül a beépítetthez hasonlít", async () => {
    stubHunsail({ 2026: races(40, 2026), 2027: offline })
    const { client } = fakeStorage()

    expect((await syncRaceCalendars(client, 2026, now)).warnings).toEqual([
      "A 2027. évi versenynaptár letöltése nem sikerült (fetch failed). A kapitányok addig a beépített példányt látják (október 30., 67 verseny).",
    ])
  })

  it("a jövő évi, még meg nem jelent naptár hiánya nem gond", async () => {
    stubHunsail({ 2027: races(176), 2028: status(404) })
    const { client } = fakeStorage()

    expect(await syncRaceCalendars(client, 2027, new Date("2027-01-15T16:05:00.000Z"))).toEqual({ counts: { 2027: 176, 2028: null }, warnings: [] })
  })

  it("ha a mentett példány nem olvasható, nem tölt le és nem ír felül", async () => {
    const calls = stubHunsail({ 2026: races(40, 2026), 2027: races(176) })
    const { client, uploads } = fakeStorage({}, { readError: "Service Unavailable" })

    const result = await syncRaceCalendars(client, 2026, now)
    expect(calls).toEqual([])
    expect(uploads.size).toBe(0)
    expect(result.warnings).toEqual([
      "A mentett 2026. évi versenynaptár nem olvasható (Service Unavailable).",
      "A mentett 2027. évi versenynaptár nem olvasható (Service Unavailable).",
    ])
  })
})

describe("GET /api/race-calendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-12-11T12:00:00.000Z"))
    storage.files = {}
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  const get = async (year: number) => {
    const response = await GET(new NextRequest(`https://www.matrozkereso.com/api/race-calendar?year=${year}`))
    return { status: response.status, body: (await response.json()) as { source?: string; fetchedAt?: string; races?: unknown[] } }
  }

  it("az élő naptárt adja, ha hihető", async () => {
    stubHunsail({ 2027: races(176) })
    storage.files["2027.json"] = saved(150, "2026-12-10T16:05:00.000Z")

    const { body } = await get(2027)
    expect(body.source).toBe("live")
    expect(body.races).toHaveLength(176)
  })

  it("a mentett példányt adja, ha a hunsail.hu nem érhető el, vagy gyanúsan kevés versenyt hoz", async () => {
    storage.files["2027.json"] = saved(150, "2026-12-10T16:05:00.000Z")

    stubHunsail({ 2027: offline })
    expect((await get(2027)).body).toMatchObject({ source: "snapshot", fetchedAt: "2026-12-10T16:05:00.000Z" })
    expect((await get(2027)).body.races).toHaveLength(150)

    stubHunsail({ 2027: races(10) })
    expect((await get(2027)).body).toMatchObject({ source: "snapshot", fetchedAt: "2026-12-10T16:05:00.000Z" })
  })

  it("mentett példány nélkül a beépítettet, ha az sincs, hibát ad", async () => {
    stubHunsail({ 2026: status(500), 2027: status(500) })

    expect((await get(2027)).body).toMatchObject({ source: "snapshot", fetchedAt: "2026-10-30T17:28:36.055Z" })
    expect((await get(2026)).status).toBe(502)
  })

  it("csak az idei és a jövő évi naptár kérhető", async () => {
    expect((await get(2029)).status).toBe(400)
  })
})
