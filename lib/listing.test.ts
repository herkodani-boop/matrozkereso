import { describe, expect, it } from "vitest"
import {
  buildApplicationMessage,
  checkListingForm,
  commitmentLabel,
  crewWanted,
  formatListingDays,
  listingDateText,
  listingPath,
  listingShareDescription,
  listingShareTitle,
  listingSlug,
  listingState,
  MAX_APPLICATION_TEXT,
  readListingForm,
  readListingPath,
  splitApplicationMessage,
  type ListingForm,
} from "./listing"

const id = "f08f7baf-1c2d-4e5f-8a9b-0c1d2e3f4a5b"

describe("listing address", () => {
  it("writes a readable address from the title", () => {
    expect(listingPath({ id, title: "Balatoni Évadnyitó" })).toBe("/hirdetes/balatoni-evadnyito-f08f7baf")
    expect(listingSlug("Őszi Űrhajós Kupa – 2. forduló!")).toBe("oszi-urhajos-kupa-2-fordulo")
    expect(listingPath({ id, title: "???" })).toBe("/hirdetes/f08f7baf")
  })

  it("cuts a long title at a word", () => {
    const slug = listingSlug("Nagyon hosszú nevű nemzetközi vitorlásverseny a Balaton teljes hosszában")
    expect(slug.length).toBeLessThanOrEqual(50)
    expect("nagyon-hosszu-nevu-nemzetkozi-vitorlasverseny-a-balaton".startsWith(slug)).toBe(true)
    expect(listingSlug("x".repeat(80))).toHaveLength(50)
  })

  it("finds the listing by the end of the address, even after the title changed", () => {
    expect(readListingPath("balatoni-evadnyito-f08f7baf")).toEqual({ from: "f08f7baf-0000-0000-0000-000000000000", to: "f08f7baf-ffff-ffff-ffff-ffffffffffff", slug: "balatoni-evadnyito" })
    expect(readListingPath("f08f7baf")?.from).toBe("f08f7baf-0000-0000-0000-000000000000")
    expect(readListingPath(id)).toEqual({ from: id, to: id, slug: "" })
    for (const bad of ["", "balatoni-evadnyito", "f08f7ba", "x'; drop table ads", "../f08f7baf"]) expect(readListingPath(bad)).toBeNull()
  })
})

describe("listing texts", () => {
  const race = { commitment: "egy-verseny", startDate: "2027-05-08", endDate: null }
  const weekend = { commitment: "egy-verseny", startDate: "2027-06-05", endDate: "2027-06-06" }

  it("writes the days", () => {
    expect(formatListingDays(race)).toBe("május 8., szombat")
    expect(formatListingDays(weekend)).toBe("június 5–6., szombat–vasárnap")
    expect(formatListingDays(weekend, true)).toBe("június 5–6.")
    expect(formatListingDays(race, true)).toBe("május 8., szombat")
    expect(formatListingDays({ commitment: null, startDate: null, endDate: null, dateText: " nyár " })).toBe("nyár")
  })

  it("shortens a season only when it covers whole months", () => {
    expect(formatListingDays({ commitment: "szezon", startDate: "2027-05-01", endDate: "2027-10-31" })).toBe("május–október")
    expect(formatListingDays({ commitment: "szezon", startDate: "2028-02-01", endDate: "2028-02-29" })).toBe("február")
    expect(formatListingDays({ commitment: "szezon", startDate: "2027-05-15", endDate: "2027-10-31" })).toBe("május 15. – október 31.")
    expect(formatListingDays({ commitment: "egy-verseny", startDate: "2027-05-01", endDate: "2027-05-31" })).toContain("május 1–31.")
  })

  it("says who is wanted, for what, when and where", () => {
    expect(listingShareTitle({ ...race, title: "Balatoni Évadnyitó", crewNeeded: 2 })).toBe("2 főt keresünk: Balatoni Évadnyitó, május 8.")
    expect(listingShareTitle({ ...weekend, title: "Ezüst szalag", crewNeeded: null })).toBe("Legénységet keresünk: Ezüst szalag, június 5–6.")
    expect(listingShareDescription({ boatName: "Sirocco", location: "Balatonfüred", level: "kezdo" })).toBe("Sirocco, Balatonfüred. Kezdőbarát, jelentkezz egy rövid üzenettel.")
    expect(listingShareDescription({ boatName: "Sirocco", location: "", level: "halado" })).toBe("Sirocco. Jelentkezz egy rövid üzenettel.")
    expect(crewWanted(1, "visitor")).toBe("1 főt keresnek")
    expect([commitmentLabel("szezon", null), commitmentLabel("egy-verseny", "Verseny"), commitmentLabel("egy-verseny", "Edzés"), commitmentLabel("egy-verseny", "Egyéb")]).toEqual(["Egész szezonra", "Egy versenyre", "Egy edzésre", "Egy alkalomra"])
  })

  it("writes the same date text as the database does when the event moves", () => {
    expect(listingDateText("2027-05-08", null)).toBe("2027. 05. 08.")
    expect(listingDateText("2027-06-05", "2027-06-06")).toBe("2027. 06. 05. – 2027. 06. 06.")
  })
})

describe("listingState", () => {
  const ad = { is_active: true, cancelled_at: null, commitment: "egy-verseny", start_date: "2027-05-08", end_date: null, max_applicants: 2 }

  it("tells why one cannot apply", () => {
    expect(listingState(ad, 1, "2027-05-08")).toBe("open")
    expect(listingState(ad, 2, "2027-05-01")).toBe("full")
    expect(listingState({ ...ad, max_applicants: null }, 500, "2027-05-01")).toBe("open")
    expect(listingState(ad, 0, "2027-05-09")).toBe("past")
    expect(listingState({ ...ad, is_active: false }, 0, "2027-05-01")).toBe("closed")
    expect(listingState({ ...ad, is_active: false, cancelled_at: "2027-04-30T10:00:00Z" }, 0, "2027-05-09")).toBe("cancelled")
  })

  it("keeps a season open until its last day", () => {
    const season = { ...ad, commitment: "szezon", start_date: "2027-05-01", end_date: "2027-10-31" }
    expect(listingState(season, 0, "2027-08-20")).toBe("open")
    expect(listingState(season, 0, "2027-11-01")).toBe("past")
  })
})

describe("application message", () => {
  it("keeps the chosen post separate from the applicant's own words", () => {
    const message = buildApplicationMessage("jib-trim", "  Két éve vitorlázom.\nSzívesen mennék. ")
    expect(message).toBe("Jelentkezett pozíció: Orrvitorla-kezelő\n\nKét éve vitorlázom.\nSzívesen mennék.")
    expect(splitApplicationMessage(message)).toEqual({ role: "Orrvitorla-kezelő", text: "Két éve vitorlázom.\nSzívesen mennék." })
    expect(splitApplicationMessage("Szia!")).toEqual({ role: null, text: "Szia!" })
    expect(buildApplicationMessage(null, " ")).toBeNull()
    expect(splitApplicationMessage(null)).toEqual({ role: null, text: "" })
  })

  it("always fits into the database column", () => {
    expect(buildApplicationMessage("x".repeat(30), "a".repeat(MAX_APPLICATION_TEXT + 200))!.length).toBeLessThanOrEqual(500)
  })
})

describe("editing a listing", () => {
  const form: ListingForm = { positions: ["mancsaft"], crewNeeded: 2, beginner: true, note: "", title: "Edzés", location: "Füred", startDate: "2027-05-08", endDate: "" }
  const single = { event_id: null, commitment: "egy-verseny", start_date: "2027-05-08", end_date: null }
  const today = "2027-05-01"

  it("checks only what belongs to the listing when an event stands behind it", () => {
    expect(checkListingForm({ ...form, title: "", location: "", startDate: "" }, { ...single, event_id: "e1" }, today)).toEqual({})
    expect(checkListingForm({ ...form, positions: [] }, { ...single, event_id: "e1" }, today)).toHaveProperty("positions")
  })

  it("checks the days of a standalone listing", () => {
    expect(checkListingForm(form, single, today)).toEqual({})
    expect(checkListingForm({ ...form, startDate: "2027-04-30" }, single, today)).toHaveProperty("startDate")
    expect(checkListingForm({ ...form, endDate: "2027-05-07" }, single, today)).toHaveProperty("endDate")
    expect(Object.keys(checkListingForm({ ...form, title: " ", location: "", startDate: "" }, single, today))).toEqual(["title", "location", "startDate"])
  })

  it("lets the captain fix the text of a season that has already started", () => {
    const season = { event_id: null, commitment: "szezon", start_date: "2027-04-01", end_date: "2027-10-31" }
    expect(checkListingForm({ ...form, startDate: "2027-04-01", endDate: "2027-10-31" }, season, today)).toEqual({})
    expect(checkListingForm({ ...form, startDate: "2027-04-01", endDate: "2027-04-20" }, season, today)).toHaveProperty("endDate")
    expect(checkListingForm({ ...form, startDate: "2027-04-01", endDate: "" }, season, today)).toHaveProperty("endDate")
  })

  it("accepts only known values from the browser", () => {
    expect(readListingForm({ positions: ["Kormányos", "", "fotós", "kormanyos"], crewNeeded: 99, beginner: "igen", note: "x".repeat(400), startDate: "2027-13-40", endDate: "holnap" })).toEqual({
      positions: ["kormanyos", "fotós"], crewNeeded: 30, beginner: false, note: "x".repeat(300), title: "", location: "", startDate: "", endDate: "",
    })
    expect(readListingForm({ crewNeeded: "abc" })).toMatchObject({ crewNeeded: 1, positions: [] })
  })

  it("ignores an applicant limit sent by an old page: it is no longer editable", () => {
    expect(readListingForm({ maxApplicants: 10 })).not.toHaveProperty("maxApplicants")
  })
})
