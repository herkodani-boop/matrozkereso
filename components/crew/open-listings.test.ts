import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase", () => ({ supabase: {} }))

import { formatListingDate } from "./open-listings"

const now = new Date("2026-10-31T12:00:00Z")

describe("formatListingDate", () => {
  it("egy napnál rövid hónapnévvel és a hét napjával, az idei évet elhagyva", () => {
    expect(formatListingDate("2026-05-09", null, "", now)).toBe("máj. 9., szombat")
    expect(formatListingDate("2026-10-31", null, "2026. 10. 31.", now)).toBe("okt. 31., szombat")
    expect(formatListingDate("2026-05-09", "2026-05-09", "", now)).toBe("máj. 9., szombat")
  })

  it("más évben az évvel, a hét napja nélkül", () => {
    expect(formatListingDate("2028-01-15", null, "", now)).toBe("2028. jan. 15.")
    expect(formatListingDate("2027-03-02", null, "", now)).toBe("2027. márc. 2.")
  })

  it("egy hónapon belüli tartományt összevon", () => {
    expect(formatListingDate("2026-05-20", "2026-05-23", "", now)).toBe("máj. 20–23.")
    expect(formatListingDate("2027-07-08", "2027-07-11", "", now)).toBe("2027. júl. 8–11.")
  })

  it("hónapokon át tartó tartományt mindkét hónappal írja ki", () => {
    expect(formatListingDate("2026-05-30", "2026-06-02", "", now)).toBe("máj. 30. – jún. 2.")
    expect(formatListingDate("2027-04-01", "2027-10-31", "", now)).toBe("2027. ápr. 1. – okt. 31.")
    expect(formatListingDate("2026-12-30", "2027-01-02", "", now)).toBe("dec. 30. – 2027. jan. 2.")
  })

  it("a „most” a budapesti naptár szerinti év: szilveszter éjfél után már az új év", () => {
    expect(formatListingDate("2027-01-15", null, "", new Date("2026-12-31T23:30:00Z"))).toBe("jan. 15., péntek")
  })

  it("dátum nélkül vagy hibás dátumnál a kapitány szövege marad", () => {
    expect(formatListingDate(null, null, "Egész szezon", now)).toBe("Egész szezon")
    expect(formatListingDate("nem dátum", null, "Hétvégén", now)).toBe("Hétvégén")
  })
})
