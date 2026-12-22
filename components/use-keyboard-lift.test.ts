import { describe, expect, it } from "vitest"
import { keyboardLift } from "@/components/use-keyboard-lift"

// A számok a hibajelentés iPhone-os képéből (CSS-pixelben, kerekítve): az ablak 210–690, a mező 545–590,
// a billentyűzet eszköztára 505-nél kezdődik.
describe("keyboardLift", () => {
  it("nem mozdít, ha a billentyűzet nem takar semmit", () => {
    expect(keyboardLift({ top: 300, bottom: 340 }, { top: 200, bottom: 450 }, 0, 800)).toBe(0)
  })

  it("az ablak aljáig (a gombokig) feljebb tolja, ha a mező felül nem csúszik ki", () => {
    // a gombokhoz 690 - (505 - 12) = 197 kell; a mező teteje 545 - 197 = 348 marad, látszik
    expect(keyboardLift({ top: 545, bottom: 590 }, { top: 210, bottom: 690 }, 0, 505)).toBe(197)
  })

  it("a mezőt mindenképp megmutatja, a gombok helyett a mezőhöz igazít, ha nincs elég hely", () => {
    // kicsi látható rész: a gombokhoz 590 kellene, de akkor a mező kicsúszna felül; a mező teteje a 12-es résnél áll meg
    expect(keyboardLift({ top: 545, bottom: 590 }, { top: 210, bottom: 900 }, 0, 322)).toBe(533)
  })

  it("figyelembe veszi, ha az iOS közben elgörgette a látható részt", () => {
    expect(keyboardLift({ top: 545, bottom: 590 }, { top: 210, bottom: 690 }, 100, 605)).toBe(97)
  })
})
