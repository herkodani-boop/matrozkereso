import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { markIfOpenedFromBrowse, noteOpenedFromBrowse, stepBackToBrowse, takeOpenedFromBrowse } from "@/components/listing/browse-memory"

const PATH = "/hirdetes/kekszalag-c2a037f4"
const click = (changes: Partial<{ button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  preventDefault: vi.fn(),
  ...changes,
})
// Visszalépne-e egy sima kattintás a listára.
function stepsBack(event = click()) {
  const back = vi.fn()
  stepBackToBrowse(event, back)
  expect(event.preventDefault).toHaveBeenCalledTimes(back.mock.calls.length)
  return back.mock.calls.length === 1
}

beforeEach(() => {
  // Az előzménybejegyzés a Next.js saját állapotával, ahogy a hirdetésre lépés után van.
  window.history.replaceState({ __NA: true }, "", PATH)
  // Egy korábbi esetből megmaradt jelölés ne számítson.
  markIfOpenedFromBrowse("/")
})

afterEach(() => {
  vi.useRealTimers()
})

describe("visszalépés a hirdetésről a Szabad helyekre", () => {
  it("a listáról nyitott hirdetésről az előzményekben lép vissza, a Next.js állapotát megtartva", () => {
    noteOpenedFromBrowse(PATH)
    markIfOpenedFromBrowse(PATH)
    expect(window.history.state.__NA).toBe(true)
    expect(window.location.pathname).toBe(PATH)
    expect(stepsBack()).toBe(true)
  })

  it("linkről vagy máshonnan érkezve a link a lista elejére visz", () => {
    markIfOpenedFromBrowse(PATH)
    expect(stepsBack()).toBe(false)
  })

  it("másik hirdetésre koppintva, vagy ha a koppintás régen volt, nem jelöl", () => {
    noteOpenedFromBrowse("/hirdetes/masik-11111111")
    markIfOpenedFromBrowse(PATH)
    expect(stepsBack()).toBe(false)

    vi.useFakeTimers()
    noteOpenedFromBrowse(PATH)
    vi.advanceTimersByTime(61_000)
    markIfOpenedFromBrowse(PATH)
    expect(stepsBack()).toBe(false)
  })

  it("a koppintás egyszer számít, a jelölés viszont a bejegyzéssel együtt megmarad", async () => {
    noteOpenedFromBrowse(PATH)
    markIfOpenedFromBrowse(PATH)
    // Innen egy másik hirdetésre lép (például az oldal alján ajánlottra): az már nem a listáról nyílt.
    window.history.pushState({ __NA: true }, "", "/hirdetes/masik-11111111")
    markIfOpenedFromBrowse("/hirdetes/masik-11111111")
    expect(stepsBack()).toBe(false)
    // A böngészővel visszalépve az előző hirdetésről ismét a listára lép vissza.
    await new Promise((resolve) => {
      window.addEventListener("popstate", resolve, { once: true })
      window.history.back()
    })
    expect(window.location.pathname).toBe(PATH)
    expect(stepsBack()).toBe(true)
  })

  it("új lapon nyitásnál (Ctrl, Cmd, Shift, középső gomb) marad a link", () => {
    noteOpenedFromBrowse(PATH)
    markIfOpenedFromBrowse(PATH)
    for (const changes of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      expect(stepsBack(click(changes))).toBe(false)
    }
  })
})

describe("a visszalépéskor kiemelt sor", () => {
  it("a legutóbb megnyitott hirdetés útvonalát egyszer adja vissza", () => {
    takeOpenedFromBrowse()
    noteOpenedFromBrowse(PATH)
    // A hirdetés oldalának betöltése nem veszi el a kiemelést.
    markIfOpenedFromBrowse(PATH)
    expect(takeOpenedFromBrowse()).toBe(PATH)
    expect(takeOpenedFromBrowse()).toBeNull()
  })

  it("fél óra után már nem emel ki", () => {
    vi.useFakeTimers()
    noteOpenedFromBrowse(PATH)
    vi.advanceTimersByTime(31 * 60_000)
    expect(takeOpenedFromBrowse()).toBeNull()
  })
})
