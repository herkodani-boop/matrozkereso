import { describe, expect, it } from "vitest"
import { buildRaceNotes, fixRaceLocations, isBigBoatRace, isRaceAlreadyAdded, parseRaceCalendarHtml } from "@/lib/race-calendar"
import snapshot2027 from "@/lib/race-calendar-2027.json"

// A hunsail.hu oldal szerkezetét utánozza: az adatok több flight-darabra bontva, JSON stringként érkeznek.
function buildHtml(events: unknown[]) {
  const payload = `27:["$","$L2b",null,{"year":2027,"events":${JSON.stringify(events)},"note":"]"}]`
  const middle = Math.floor(payload.length / 2)
  return [payload.slice(0, middle), payload.slice(middle)]
    .map((part) => `<script>self.__next_f.push([1,${JSON.stringify(part)}])</script>`)
    .join("")
}

const raiffeisen = {
  id: 10190,
  slug: "raiffeisen-ifjusagi-kupa-2027",
  title: "Raiffeisen ifjúsági  kupa",
  start_ms: 1807912800000,
  start_iso: "2027-04-16T22:00:00+02:00",
  end_ms: 1807999200000,
  location: "Balatonföldvár",
  category: 4,
  eventMeta: {
    host: "Spartacus Vitorlás Egylet",
    homepage: "",
    boatClasses: [
      { boatClass: { name: "ILCA 4" } },
      { boatClass: { name: "Optimist" } },
      { boatClass: { name: "ILCA 4" } },
    ],
  },
}

describe("parseRaceCalendarHtml", () => {
  it("reads the events split across flight chunks and uses Budapest dates", () => {
    const [race] = parseRaceCalendarHtml(buildHtml([raiffeisen]))

    expect(race).toEqual({
      id: 10190,
      title: "Raiffeisen ifjúsági kupa",
      startDate: "2027-04-17",
      endDate: "2027-04-18",
      oneDay: false,
      location: "Balatonföldvár",
      category: "Verseny",
      host: "Spartacus Vitorlás Egylet",
      boatClasses: ["ILCA 4", "Optimist"],
      homepage: null,
      detailsUrl: "https://mvszhirdetotabla.hu/raiffeisen-ifjusagi-kupa-2027",
    })
  })

  it("fixes misspelled place names from the place list and leaves other texts alone", () => {
    const races = parseRaceCalendarHtml(buildHtml([
      { ...raiffeisen, id: 1, slug: "a", location: "Siofok" },
      { ...raiffeisen, id: 2, slug: "b", location: "Bdacsony" },
      { ...raiffeisen, id: 3, slug: "c", location: "BYC, Balatonfüred" },
      { ...raiffeisen, id: 4, slug: "d", location: "Pécs" },
    ]))
    expect(races.map((race) => race.location).sort()).toEqual(["BYC, Balatonfüred", "Badacsony", "Pécs", "Siófok"])
    expect(fixRaceLocations([{ location: "Siofok" }, { location: "Tihany" }])).toEqual([{ location: "Siófok" }, { location: "Tihany" }])
  })

  it("marks same-day races as one-day and sorts by start date", () => {
    const oneDay = { ...raiffeisen, id: 1, slug: "a", title: "Egynapos", start_ms: 1807999200000, end_ms: 1807999200000 }
    const races = parseRaceCalendarHtml(buildHtml([oneDay, raiffeisen]))

    expect(races.map((race) => race.title)).toEqual(["Raiffeisen ifjúsági kupa", "Egynapos"])
    expect(races[1]).toMatchObject({ startDate: "2027-04-18", endDate: "2027-04-18", oneDay: true })
  })

  it("skips incomplete entries and rejects non-http homepages", () => {
    const races = parseRaceCalendarHtml(buildHtml([
      { ...raiffeisen, id: 2, title: "" },
      { ...raiffeisen, id: 3, eventMeta: { ...raiffeisen.eventMeta, homepage: "javascript:alert(1)" } },
    ]))

    expect(races).toHaveLength(1)
    expect(races[0]).toMatchObject({ id: 3, homepage: null })
  })

  it("throws when the page no longer contains the calendar data", () => {
    expect(() => parseRaceCalendarHtml("<html></html>")).toThrow()
  })
})

describe("buildRaceNotes", () => {
  it("summarizes host and links, without repeating the plain race category", () => {
    const [race] = parseRaceCalendarHtml(buildHtml([raiffeisen]))

    expect(buildRaceNotes(race)).toBe(
      "Rendező: Spartacus Vitorlás Egylet\nVersenykiírás és részletek: https://mvszhirdetotabla.hu/raiffeisen-ifjusagi-kupa-2027",
    )
  })

  it("keeps a category that says more than the event type", () => {
    const [race] = parseRaceCalendarHtml(buildHtml([{ ...raiffeisen, category: 1 }]))

    expect(buildRaceNotes(race).split("\n")[0]).toBe("Kategória: Magyar bajnokság")
  })
})

describe("isBigBoatRace", () => {
  it("keeps races with at least one crewed class", () => {
    expect(isBigBoatRace({ boatClasses: ["Yardstick I. csoport", "Katamarán"] })).toBe(true)
    expect(isBigBoatRace({ boatClasses: ["Regina"] })).toBe(true)
    expect(isBigBoatRace({ boatClasses: ["15-ös túrajolle", "25-ös túrajolle"] })).toBe(true)
    expect(isBigBoatRace({ boatClasses: ["Kalóz", "Flaar 18", "Dragon"] })).toBe(true)
  })

  it("sets aside dinghy and youth races", () => {
    expect(isBigBoatRace({ boatClasses: ["ILCA 4", "ILCA 6", "Optimist"] })).toBe(false)
    expect(isBigBoatRace({ boatClasses: ["Flying Dutchman", "Star", "Formula 18"] })).toBe(false)
    expect(isBigBoatRace({ boatClasses: ["Optimist - Nádas", "420"] })).toBe(false)
    expect(isBigBoatRace({ boatClasses: ["Kalóz Junior", "O'pen Skiff", "RS Feva", "Nacra 15"] })).toBe(false)
  })

  it("treats races without a known class as crewed", () => {
    expect(isBigBoatRace({ boatClasses: [] })).toBe(true)
    expect(isBigBoatRace({ boatClasses: ["TÖRÖLVE"] })).toBe(true)
  })

  it("splits the 2027 calendar as expected", () => {
    const small = snapshot2027.races.filter((race) => !isBigBoatRace(race)).map((race) => race.title)
    expect(small).toHaveLength(20)
    expect(small).toContain("Kékpántlika")
    expect(small).not.toContain("58.Kékszalag Raiffeisen Nagydíj")
    expect(small).not.toContain("MVSZ Nagyhajós Bajnokság")
  })
})

describe("isRaceAlreadyAdded", () => {
  const race = { title: "Kékszalag", startDate: "2027-07-15", detailsUrl: "https://hunsail.hu/esemeny/123" }
  it("a naptárból felvett versenyt a kiírás linkjéről ismeri fel", () => {
    expect(isRaceAlreadyAdded(race, [{ title: "Más név", startDate: "2027-07-16", details: `Versenykiírás és részletek: ${race.detailsUrl}` }])).toBe(true)
  })
  it("a kézzel felvettet a kezdőnap és a név alapján", () => {
    expect(isRaceAlreadyAdded(race, [{ title: "  kékszalag ", startDate: "2027-07-15", details: "" }])).toBe(true)
    expect(isRaceAlreadyAdded(race, [{ title: "Kékszalag", startDate: "2026-07-15", details: "" }])).toBe(false)
  })
  it("üres eseménylistánál nincs felvéve", () => {
    expect(isRaceAlreadyAdded(race, [])).toBe(false)
  })
})
