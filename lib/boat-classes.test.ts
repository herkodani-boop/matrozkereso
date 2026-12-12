import { describe, expect, it } from "vitest"
import { collectBoatClasses, isSameBoatClass, suggestBoatClasses, yardstickGroups } from "@/lib/boat-classes"
import snapshot2027 from "@/lib/race-calendar-2027.json"

describe("collectBoatClasses", () => {
  it("keeps the big-boat classes, most raced first, and drops scoring groups and dinghies", () => {
    const classes = collectBoatClasses([
      { boatClasses: ["70-es cirkáló", "Yardstick I. csoport", "ORC", "Optimist"] },
      { boatClasses: ["70-es cirkáló", "Összevont cirkáló", "Kalóz", "TÖRÖLVE"] },
      { boatClasses: ["J70", "  Elliott   770 ", "ORC double handed", "ILCA 7"] },
    ])
    expect(classes).toEqual(["70-es cirkáló", "Elliott 770", "J70"])
  })

  it("merges spellings that differ only in case, keeping the more common one", () => {
    const classes = collectBoatClasses([{ boatClasses: ["NAU TEN"] }, { boatClasses: ["NAU TEN"] }, { boatClasses: ["Nau Ten"] }])
    expect(classes).toEqual(["NAU TEN"])
  })

  it("counts a class once per race", () => {
    const classes = collectBoatClasses([{ boatClasses: ["Dragon", "Dragon"] }, { boatClasses: ["Folkboat"] }, { boatClasses: ["Folkboat"] }])
    expect(classes).toEqual(["Folkboat", "Dragon"])
  })

  it("finds the cruiser classes in the bundled 2027 calendar", () => {
    const classes = collectBoatClasses(snapshot2027.races)
    expect(classes).toEqual(expect.arrayContaining(["70-es cirkáló", "30-as cirkáló", "Európa 30-as", "J24", "Dragon", "Bavaria 32"]))
    expect(classes.some((name) => /yardstick|^orc|optimist|kalóz|ilca|törölve/i.test(name))).toBe(false)
  })
})

describe("suggestBoatClasses", () => {
  const classes = ["Katamarán", "11m One Design", "Elliott 770", "Nau 370 Run", "70-es cirkáló", "J70", "Európa 30-as", "X-35 Hungary", "J24"]

  it("offers the class that starts with the typed text first", () => {
    expect(suggestBoatClasses(classes, "7")).toEqual(["70-es cirkáló", "Elliott 770", "Nau 370 Run", "J70"])
  })

  it("ignores accents, case, spaces and hyphens", () => {
    expect(suggestBoatClasses(classes, "europa")).toEqual(["Európa 30-as"])
    expect(suggestBoatClasses(classes, "70es")).toEqual(["70-es cirkáló"])
    expect(suggestBoatClasses(classes, "j 2")).toEqual(["J24"])
    expect(suggestBoatClasses(classes, "x35")).toEqual(["X-35 Hungary"])
  })

  it("matches the start of any word", () => {
    expect(suggestBoatClasses(classes, "cirk")).toEqual(["70-es cirkáló"])
  })

  it("offers nothing for an empty field or an exact class name", () => {
    expect(suggestBoatClasses(classes, "  ")).toEqual([])
    expect(suggestBoatClasses(classes, "70-es cirkáló")).toEqual([])
  })

  it("still offers the proper spelling when only the case differs", () => {
    expect(suggestBoatClasses(classes, "j70")).toEqual(["J70"])
  })

  it("stops at the limit", () => {
    expect(suggestBoatClasses(classes, "a", 2)).toHaveLength(2)
  })
})

describe("isSameBoatClass", () => {
  it("matches the same class written differently", () => {
    expect(isSameBoatClass("70-es cirkáló", "70-es cirkáló")).toBe(true)
    expect(isSameBoatClass("70es Cirkalo", "70-es cirkáló")).toBe(true)
    expect(isSameBoatClass("j 70", "J70")).toBe(true)
    expect(isSameBoatClass("X-35", "X-35 Hungary")).toBe(true)
    expect(isSameBoatClass("Bavaria 32 Cruiser", "Bavaria 32")).toBe(true)
  })

  it("does not match a different model, a missing number or half a word", () => {
    expect(isSameBoatClass("75-ös cirkáló", "70-es cirkáló")).toBe(false)
    expect(isSameBoatClass("Bavaria", "Bavaria 32")).toBe(false)
    expect(isSameBoatClass("Bavaria 32", "Bavaria 320")).toBe(false)
    expect(isSameBoatClass("Dragon", "Dragonfly")).toBe(false)
    expect(isSameBoatClass("8m One Design", "8m OPEN")).toBe(false)
    expect(isSameBoatClass("J", "J70")).toBe(false)
  })
})

describe("yardstickGroups", () => {
  it("shortens the listed Yardstick groups and ignores the other classes", () => {
    expect(yardstickGroups(["Dolphin", "Yardstick I. csoport", "Yardstick II. csoport", "Yardstick III. csoport", "ORC"])).toEqual(["I.", "II.", "III."])
    expect(yardstickGroups(["Yardstick I/1 csoport", "Yardstick I/2 csoport", "8m OPEN"])).toEqual(["I."])
    expect(yardstickGroups(["Yardstick III. csoport", "Yardstick I. csoport", "Yardstick Open csoport", "Yardstick II/2 csoport"])).toEqual(["I.", "II.", "III.", "Open"])
    expect(yardstickGroups(["Yardstick Open csoport"])).toEqual(["Open"])
    expect(yardstickGroups(["Yardstick"])).toEqual([""])
    expect(yardstickGroups(["70-es cirkáló", "J24"])).toEqual([])
  })
})
