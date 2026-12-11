import { describe, expect, it } from "vitest"
import { readCompletionInput, TERMS_ERROR, validateCompletion } from "@/lib/profile-completion"

const adult = `${new Date().getFullYear() - 30}-05-14`
const child = `${new Date().getFullYear() - 15}-05-14`

describe("readCompletionInput", () => {
  it("levágja a szóközöket, és csak ismert szintet és valódi igen értéket fogad el", () => {
    const input = readCompletionInput({ fullName: "  Szabó Anna ", phone: " +36 30 123 4567 ", birthdate: adult, level: "guru", terms: "true", skipper: 1 })
    expect(input).toEqual({ fullName: "Szabó Anna", phone: "+36 30 123 4567", birthdate: adult, level: null, terms: false, skipper: false })
  })

  it("a túl hosszú nevet levágja", () => {
    expect(readCompletionInput({ fullName: "a".repeat(500) }).fullName).toHaveLength(120)
  })
})

describe("validateCompletion", () => {
  it("minden kötelező mezőt számon kér", () => {
    const errors = validateCompletion({ fullName: "", phone: "", birthdate: "", level: null, skipper: false, terms: false })
    expect(Object.keys(errors).sort()).toEqual(["birthdate", "fullName", "level", "phone", "terms"])
    expect(errors.terms).toBe(TERMS_ERROR)
  })

  it("18 év alatt nem enged tovább, és a hibás telefonszámot is jelzi", () => {
    const errors = validateCompletion({ fullName: "Szabó Anna", phone: "12", birthdate: child, level: "kezdo", skipper: false, terms: true })
    expect(errors.birthdate).toBe("A Matrózkeresőt csak 18 év felettiek használhatják.")
    expect(errors.phone).toBe("Adj meg egy érvényes telefonszámot (7–15 számjegy).")
  })

  it("a kapitánytól nem kér tapasztalati szintet", () => {
    expect(validateCompletion({ fullName: "Kovács Péter", phone: "+36 30 123 4567", birthdate: adult, level: null, skipper: true, terms: true })).toEqual({})
  })

  it("a jól kitöltött matrózt átengedi", () => {
    expect(validateCompletion({ fullName: "Szabó Anna", phone: "+36 30 123 4567", birthdate: adult, level: "halado", skipper: false, terms: true })).toEqual({})
  })
})
