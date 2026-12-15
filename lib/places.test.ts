import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { canonicalPlaceName, findPlace, normalizePlaceText, PLACE_ALIASES, PLACES, suggestPlaces } from "./places"

describe("helylista", () => {
  it("a kulcsok és a keresési alakok egyediek", () => {
    expect(new Set(PLACES.map((place) => place.key)).size).toBe(PLACES.length)
    expect(new Set(PLACE_ALIASES.map((entry) => entry.alias)).size).toBe(PLACE_ALIASES.length)
  })

  it("minden településnek van része és hihető koordinátája", () => {
    for (const place of PLACES) {
      expect(["északi", "déli", "egyéb"]).toContain(place.part)
      expect(place.latitude).toBeGreaterThan(45.7)
      expect(place.latitude).toBeLessThan(48.6)
      expect(place.longitude).toBeGreaterThan(16)
      expect(place.longitude).toBeLessThan(23)
    }
  })

  it("a versenynaptár minden helyszínét ismeri", () => {
    const calendar = JSON.parse(readFileSync(join(process.cwd(), "lib/race-calendar-2027.json"), "utf8")) as { races: { location: string }[] }
    const unknown = calendar.races.map((race) => race.location).filter((location) => location && !findPlace(location))
    expect(unknown).toEqual([])
  })

  it("az adatbázis migrációja ugyanazokat az alakokat tartalmazza (node scripts/generate-place-sql.mjs)", () => {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations/place-keys-migration.sql"), "utf8")
    const rows = Array.from(sql.matchAll(/^\s+\('([a-z0-9 ]+)', '([a-z0-9-]+)'\),?$/gm), (match) => ({ alias: match[1], key: match[2] }))
    expect(rows).toEqual(PLACE_ALIASES.map(({ alias, key }) => ({ alias, key })))
  })
})

describe("normalizePlaceText", () => {
  it("ékezet és írásjel nélküli kisbetűs alak", () => {
    expect(normalizePlaceText("  Balatonfüred, Déli-kikötő ")).toBe("balatonfured deli kikoto")
    expect(normalizePlaceText("Őrs / Újlak")).toBe("ors ujlak")
    expect(normalizePlaceText("")).toBe("")
  })
})

describe("findPlace", () => {
  it.each([
    ["Balatonfüred", "balatonfured"],
    ["Füred", "balatonfured"],
    ["balatonfured", "balatonfured"],
    ["BYC, Balatonfüred", "balatonfured"],
    ["BYC", "balatonfured"],
    ["Füredi Yacht Club", "balatonfured"],
    ["Déli kikötő", "balatonfured"],
    ["Kenese", "balatonkenese"],
    ["Földvár", "balatonfoldvar"],
    ["Balatonföldvár, Spartacus", "balatonfoldvar"],
    ["Siofok kikötő", "siofok"],
    ["Tihanyrév", "tihany"],
    ["Bdacsony", "badacsony"],
    ["agárd", "agard"],
    ["BalatonBadacsony", "badacsony"],
    ["Balatonzamárdi", "zamardi"],
    ["Balatontihany", "tihany"],
  ])("%s → %s", (text, key) => {
    expect(findPlace(text)?.key).toBe(key)
  })

  it("a leghosszabb egyezés nyer", () => {
    expect(findPlace("Balatonfüred, Siófok")?.key).toBe("balatonfured")
    expect(findPlace("Siófok")?.key).toBe("siofok")
  })

  it("egész szót keres, nem szórészletet", () => {
    expect(findPlace("Lovasberény")).toBeNull()
    expect(findPlace("Szemesi tanya")).toBeNull()
  })

  it("nincs egyezés: null", () => {
    expect(findPlace("Pécs")).toBeNull()
    expect(findPlace("   ")).toBeNull()
    expect(findPlace(null)).toBeNull()
  })
})

describe("canonicalPlaceName", () => {
  it("a település ismert alakját a szabályos névre cseréli", () => {
    expect(canonicalPlaceName("Siofok")).toBe("Siófok")
    expect(canonicalPlaceName("Bdacsony")).toBe("Badacsony")
    expect(canonicalPlaceName("füred")).toBe("Balatonfüred")
  })

  it("kikötő nevét és összetett szöveget nem ír át", () => {
    expect(canonicalPlaceName("BYC")).toBeNull()
    expect(canonicalPlaceName("Balatonfüred, BYC")).toBeNull()
    expect(canonicalPlaceName("Pécs")).toBeNull()
  })
})

describe("suggestPlaces", () => {
  it("gépelés közben településeket és kikötőket ajánl", () => {
    expect(suggestPlaces("füre")).toEqual(["Balatonfüred", "Balatonfüred, BYC", "Balatonfüred, Füredi Yacht Club", "Balatonfüred, Déli kikötő"])
    expect(suggestPlaces("byc")).toEqual(["Balatonfüred, BYC"])
    expect(suggestPlaces("siof")).toEqual(["Siófok"])
  })

  it("a pontos beírást nem ajánlja újra, az üreset sem", () => {
    expect(suggestPlaces("Siófok")).toEqual([])
    expect(suggestPlaces("  ")).toEqual([])
  })

  it("a felső korlátot betartja", () => {
    expect(suggestPlaces("bal", 3)).toHaveLength(3)
  })
})

