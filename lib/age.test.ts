import { describe, expect, it } from "vitest"
import { ageOn, birthdateError } from "@/lib/age"

const today = new Date(2026, 11, 10)

describe("életkor", () => {
  it("a születésnapig még az előző életkort adja", () => {
    expect(ageOn("2008-12-10", today)).toBe(18)
    expect(ageOn("2008-12-11", today)).toBe(17)
    expect(ageOn("nem dátum", today)).toBeNull()
  })

  it("korhatár nincs: a 18 év alatti születési dátumot is elfogadja", () => {
    expect(birthdateError("2008-12-10", today)).toBeNull()
    expect(birthdateError("2008-12-11", today)).toBeNull()
    expect(birthdateError("2014-06-04", today)).toBeNull()
  })

  it("a hiányzó, jövőbeli és képtelen dátumot külön jelzi", () => {
    expect(birthdateError("", today)).toMatch(/kötelező/)
    expect(birthdateError("2027-01-01", today)).toMatch(/jövőben/)
    expect(birthdateError("1800-01-01", today)).toMatch(/érvényes/)
  })
})
