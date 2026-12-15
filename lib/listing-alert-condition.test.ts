import { describe, expect, it } from "vitest"
import { adMatchesAlert, alertFromFilters, alertSummary, describeAlert, normalizeAlertCondition, sameAlert } from "@/lib/listing-alert-condition"

const ad = (patch: Partial<{ positions: unknown; commitment: string | null; experience_level: string | null }> = {}) => ({
  positions: ["fordeck"], commitment: "egy-verseny", experience_level: "kezdo", ...patch,
})

describe("normalizeAlertCondition", () => {
  it("csak ismert posztot tart meg, rendezve és ismétlés nélkül; a keresőszót és a szintet nem veszi át", () => {
    expect(alertFromFilters({ posts: ["fordeck", "xyz", "mast", "fordeck"], commitment: "osszes" })).toEqual({ posts: ["mast", "fordeck"], commitment: null })
    expect(normalizeAlertCondition({ posts: "mast", commitment: "szezon" })).toEqual({ posts: [], commitment: "szezon" })
  })

  it("a sorrend nem számít az egyezésnél", () => {
    expect(sameAlert(alertFromFilters({ posts: ["fordeck", "mast"], commitment: "szezon" }), alertFromFilters({ posts: ["mast", "fordeck"], commitment: "szezon" }))).toBe(true)
    expect(sameAlert({ posts: [], commitment: null }, { posts: [], commitment: "szezon" })).toBe(false)
  })
})

describe("adMatchesAlert", () => {
  it("a posztra illik, a „Bármit, segítek” és a poszt nélküli hirdetés mindig", () => {
    const condition = { posts: ["fordeck"], commitment: null }
    expect(adMatchesAlert(ad(), condition, null)).toBe(true)
    expect(adMatchesAlert(ad({ positions: ["kormanyos"] }), condition, null)).toBe(false)
    expect(adMatchesAlert(ad({ positions: ["kormanyos", "mancsaft"] }), condition, null)).toBe(true)
    expect(adMatchesAlert(ad({ positions: [] }), condition, null)).toBe(true)
    expect(adMatchesAlert(ad({ positions: ["Foredeck"] }), condition, null)).toBe(true)
  })

  it("a mire szól szűrő", () => {
    expect(adMatchesAlert(ad({ commitment: "szezon" }), { posts: [], commitment: "egy-verseny" }, null)).toBe(false)
    expect(adMatchesAlert(ad({ commitment: "szezon" }), { posts: [], commitment: null }, null)).toBe(true)
  })

  it("a szint a profilból jön: kezdőnek a kezdőbarát, haladónak a szint nélküli régi is, profinak és szint nélkül minden", () => {
    const any = { posts: [], commitment: null }
    expect(adMatchesAlert(ad({ experience_level: "halado" }), any, "kezdo")).toBe(false)
    expect(adMatchesAlert(ad({ experience_level: null }), any, "kezdo")).toBe(false)
    expect(adMatchesAlert(ad({ experience_level: null }), any, "halado")).toBe(true)
    expect(adMatchesAlert(ad({ experience_level: "profi" }), any, "halado")).toBe(false)
    expect(adMatchesAlert(ad({ experience_level: "profi" }), any, "profi")).toBe(true)
    expect(adMatchesAlert(ad({ experience_level: "profi" }), any, null)).toBe(true)
  })
})

describe("describeAlert", () => {
  it("a panel sorai", () => {
    expect(describeAlert({ posts: ["fordeck"], commitment: null }, "kezdo")).toEqual([
      { label: "Poszt", value: "Orrban, vagy bármi (segítő legénység)" },
      { label: "Szint", value: "kezdőbarát helyek, a profilod szerint" },
      { label: "Mire", value: "egy alkalomra és egész szezonra is" },
    ])
    expect(describeAlert({ posts: [], commitment: "szezon" }, undefined).map((line) => line.value)).toEqual(["bármely poszt", "a profilodban megadott szinted szerint", "egész szezonra"])
    expect(alertSummary({ posts: ["mancsaft"], commitment: "egy-verseny" })).toBe("Bármi (segítő legénység) · egy alkalomra")
  })
})
