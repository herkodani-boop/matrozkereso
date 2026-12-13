import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { budapestToUtc, marketingPrompt, marketingWeekStart, toDraftRow, unknownNumbers, type MarketingInput, type ProposedDraft } from "@/lib/marketing-agent"

const BASE = "https://test.matrozkereso.com"

const input: MarketingInput = {
  todayKey: "2027-04-14",
  races: [{ title: "Kékszalag", days: "július 8–11., csütörtök–vasárnap", location: "Balatonfüred", bigBoat: true, link: null }],
  listings: [
    {
      id: "3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b",
      title: "Kékszalag a Szélvésszel",
      boat: "Szélvész",
      boatType: "Asso 99",
      location: "Balatonfüred",
      days: "július 8–11., csütörtök–vasárnap",
      crewNeeded: 3,
      beginner: true,
      link: `${BASE}/hirdetes/kekszalag-a-szelvesszel-3f2b8c1e`,
    },
  ],
  totals: { users: 140, boats: 31, openListings: 12, newUsersThisWeek: 9, newListingsThisWeek: 4 },
  recentPosts: ["Indul a szezon!"],
}

const draft = (overrides: Partial<ProposedDraft>): ProposedDraft => ({
  kind: "post",
  text: "A Szélvész 3 matrózt keres a Kékszalagra.",
  suggested_day: "2027-04-16",
  suggested_time: "19:00",
  image_hint: "A hajó fotója.",
  image: "listing:3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b",
  link: input.listings[0].link,
  listing_ids: ["3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b"],
  ...overrides,
})

describe("marketingWeekStart", () => {
  it("runs from Wednesday to Sunday and points at that week's Wednesday", () => {
    expect(marketingWeekStart("2026-12-14")).toBeNull() // hétfő
    expect(marketingWeekStart("2026-12-15")).toBeNull() // kedd
    expect(marketingWeekStart("2026-12-16")).toBe("2026-12-16") // szerda
    expect(marketingWeekStart("2026-12-19")).toBe("2026-12-16") // szombat
    expect(marketingWeekStart("2026-12-20")).toBe("2026-12-16") // vasárnap
  })
})

describe("budapestToUtc", () => {
  it("converts Budapest local time in winter and in summer", () => {
    expect(budapestToUtc("2026-12-17", "19:00")?.toISOString()).toBe("2026-12-17T18:00:00.000Z")
    expect(budapestToUtc("2027-07-01", "19:30")?.toISOString()).toBe("2027-07-01T17:30:00.000Z")
    expect(budapestToUtc("2027-07-01", "00:00")?.toISOString()).toBe("2027-06-30T22:00:00.000Z")
  })

  it("rejects malformed values", () => {
    expect(budapestToUtc("holnap", "19:00")).toBeNull()
    expect(budapestToUtc("2027-07-01", "25:00")).toBeNull()
  })
})

describe("unknownNumbers", () => {
  it("lists numbers that were not in Claude's input, ignoring links", () => {
    expect(unknownNumbers("Már 140 tag és 500 hajó! https://x.hu/a-123", "felhasználó: 140")).toEqual(["500"])
  })

  it("ignores the seconds and scene numbers of a Reel script", () => {
    expect(unknownNumbers("Jelenetek (kb. 20 mp):\n1. (0–4 mp) Fotó.\n2. (4–10 mp) Lista, 300 hely.", "")).toEqual(["300"])
  })
})

describe("marketingPrompt", () => {
  it("gives races, listings with links, totals and earlier posts, and no personal fields", () => {
    const prompt = marketingPrompt(input)
    expect(prompt).toContain("Kékszalag · július 8–11.")
    expect(prompt).toContain(`link: ${input.listings[0].link}`)
    expect(prompt).toContain("regisztrált felhasználó: 140")
    expect(prompt).toContain("Indul a szezon!")
    expect(prompt).not.toMatch(/kapitány neve|e-mail|telefon/i)
  })
})

describe("toDraftRow", () => {
  const now = new Date("2027-04-14T18:00:00Z")
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", BASE)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("keeps a listing post with its link, image and Budapest time", () => {
    const source = marketingPrompt(input)
    expect(toDraftRow(draft({}), input, source, now)).toEqual({
      kind: "post",
      body: "A Szélvész 3 matrózt keres a Kékszalagra.",
      suggested_at: "2027-04-16T17:00:00.000Z",
      image_hint: "A hajó fotója.",
      image_url: "listing:3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b",
      link: input.listings[0].link,
      listing_ids: ["3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b"],
      check_note: null,
    })
  })

  it("drops contact details, unknown listings, foreign links and far-off times, and flags invented numbers", () => {
    const source = marketingPrompt(input)
    const row = toDraftRow(
      draft({ text: "Írj: kapitany@pelda.hu, +36 30 123 4567. Már 900 tagunk van!", image: "listing:ismeretlen", link: "https://rossz.hu", listing_ids: ["ismeretlen"], suggested_day: "2027-09-01" }),
      input,
      source,
      now,
    )!
    expect(row.body).not.toMatch(/@|123 4567/)
    expect(row.image_url).toBeNull()
    expect(row.listing_ids).toEqual([])
    expect(row.link).toBe(BASE)
    expect(row.suggested_at).toBeNull()
    expect(row.check_note).toBe("Ellenőrizd: 900 nem szerepel Claude adatai között.")
  })

  it("keeps no image or link on a Reel idea, and drops an empty draft", () => {
    const source = marketingPrompt(input)
    const reel = toDraftRow(draft({ kind: "reel", image: "hero", link: "" }), input, source, now)!
    expect(reel.image_url).toBeNull()
    expect(reel.link).toBeNull()
    expect(toDraftRow(draft({ text: "  " }), input, source, now)).toBeNull()
  })
})
