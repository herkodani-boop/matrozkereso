import { describe, expect, it } from "vitest"
import { ageOn, birthdateError, MINIMUM_AGE_MESSAGE } from "@/lib/age"

const today = new Date(2026, 11, 10)

describe("életkor", () => {
  it("a születésnapig még az előző életkort adja", () => {
    expect(ageOn("2008-12-10", today)).toBe(18)
    expect(ageOn("2008-12-11", today)).toBe(17)
    expect(ageOn("nem dátum", today)).toBeNull()
  })

  it("csak 18 év felett fogadja el a születési dátumot", () => {
    expect(birthdateError("2008-12-10", today)).toBeNull()
    expect(birthdateError("2008-12-11", today)).toBe(MINIMUM_AGE_MESSAGE)
    expect(birthdateError("2026-06-04", today)).toBe(MINIMUM_AGE_MESSAGE)
  })

  it("a hiányzó, jövőbeli és képtelen dátumot külön jelzi", () => {
    expect(birthdateError("", today)).toMatch(/kötelező/)
    expect(birthdateError("2027-01-01", today)).toMatch(/jövőben/)
    expect(birthdateError("1800-01-01", today)).toMatch(/érvényes/)
  })
})
