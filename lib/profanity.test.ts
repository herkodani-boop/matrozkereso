import { describe, expect, it } from "vitest"
import { findProfanity } from "@/lib/profanity"

describe("findProfanity", () => {
  it("stops the worst words, also with accents, capitals, inflections and tricks", () => {
    expect(findProfanity("Ez egy KURVA jó hajó")).toBe("kurva")
    expect(findProfanity("Szia, kurvaanyád")).toBe("kurvaanyad")
    expect(findProfanity("micsoda faszság ez")).toBe("faszsag")
    expect(findProfanity("k u r v a")).toBe("kurva")
    expect(findProfanity("k.u.r.v.a")).toBe("kurva")
    expect(findProfanity("g3ci")).toBe("geci")
    expect(findProfanity("kibaszott szél")).toBe("kibaszott")
    expect(findProfanity("what the fuuuck")).toBe("fuuuck")
  })

  it("lets ordinary sailing and Hungarian words through", () => {
    for (const text of [
      "Faszerkezetes hajó, faszén grillezés a kikötőben",
      "Szárazföldi edzés, szárny, szarvas a parton",
      "Basszusgitáros csapattagot is keresünk",
      "Baszk vitorlás vendégek",
      "Picasso-kiállítás után vitorlázunk",
      "Kalóz, Folkboat, 70-es cirkáló, Scunthorpe",
      "Shiitake gombás vacsora a parton",
    ]) {
      expect(findProfanity(text), text).toBeNull()
    }
  })

  it("checks every field it gets", () => {
    expect(findProfanity("Szép hajó", null, "Balatonfüred", "seggfej")).toBe("seggfej")
    expect(findProfanity(undefined, "")).toBeNull()
  })
})
