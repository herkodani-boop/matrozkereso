// @vitest-environment jsdom
import { act, render } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { computeKeyboardCover, revealDelta, useKeyboardFit } from "@/components/use-keyboard-fit"

function Box() {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  useKeyboardFit(el)
  return (
    <div data-testid="box" ref={setEl}>
      <input data-testid="field" />
    </div>
  )
}

describe("computeKeyboardCover", () => {
  it("billentyűzetnek a legalább 80 képpontos eltakarást veszi", () => {
    expect(computeKeyboardCover(844, 508, 0, 1)).toBe(336)
    expect(computeKeyboardCover(844, 800, 0, 1)).toBe(0) // böngészősáv ingadozása
    expect(computeKeyboardCover(844, 844, 0, 1)).toBe(0)
  })
  it("a kijjebb panelt oldalt (offsetTop) levonja", () => {
    expect(computeKeyboardCover(844, 508, 100, 1)).toBe(236)
  })
  it("nagyított (összecsippentett) oldalon nem billentyűzet", () => {
    expect(computeKeyboardCover(844, 400, 0, 2)).toBe(0)
  })
})

describe("revealDelta", () => {
  it("ami már látszik, ahhoz nem nyúl", () => {
    expect(revealDelta(200, 240, 0, 508)).toBe(0)
  })
  it("a billentyűzet fölé (eszköztárnyi hellyel) görgeti a takarásban lévő mezőt", () => {
    expect(revealDelta(430, 500, 0, 508)).toBe(500 - (508 - 88))
  })
  it("a magas mezőnél a teteje nem megy ki felül", () => {
    expect(revealDelta(300, 900, 0, 508)).toBe(300 - 12)
  })
  it("felül kilógó mezőt lejjebb hoz", () => {
    expect(revealDelta(-30, 10, 0, 508)).toBe(-42)
  })
})

describe("useKeyboardFit", () => {
  const original = Object.getOwnPropertyDescriptor(window, "visualViewport")
  let vv: EventTarget & { height: number; offsetTop: number; scale: number }
  beforeEach(() => {
    vv = Object.assign(new EventTarget(), { height: 844, offsetTop: 0, scale: 1 })
    Object.defineProperty(window, "visualViewport", { configurable: true, value: vv })
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 })
  })
  afterEach(() => {
    if (original) Object.defineProperty(window, "visualViewport", original)
    else delete (window as { visualViewport?: unknown }).visualViewport
  })

  it("billentyűzettel alsó belső margót ad, a tartó helyét és méretét nem írja át; nélküle visszaadja", () => {
    const { getByTestId } = render(<Box />)
    const box = getByTestId("box")
    expect(box.style.paddingBottom).toBe("")
    act(() => {
      vv.height = 508
      vv.dispatchEvent(new Event("resize"))
    })
    expect(box.style.paddingBottom).toBe("calc(336px + 1rem)")
    expect(box.style.height).toBe("")
    expect(box.style.top).toBe("")
    act(() => {
      vv.height = 844
      vv.dispatchEvent(new Event("resize"))
    })
    expect(box.style.paddingBottom).toBe("")
  })

  it("görgetéskor (vv scroll) nem ír a stílusba", () => {
    const { getByTestId } = render(<Box />)
    const box = getByTestId("box")
    act(() => {
      vv.height = 508
      vv.dispatchEvent(new Event("resize"))
    })
    const spy = vi.spyOn(box.style, "setProperty")
    act(() => {
      vv.offsetTop = 120
      vv.dispatchEvent(new Event("scroll"))
    })
    expect(spy).not.toHaveBeenCalled()
  })

  it("a takarásban lévő mezőre fókuszálva kis késéssel a látható sávba görget", () => {
    vi.useFakeTimers()
    const { getByTestId } = render(<Box />)
    const box = getByTestId("box")
    const field = getByTestId("field")
    box.scrollTop = 0
    field.getBoundingClientRect = () => ({ top: 430, bottom: 500 }) as DOMRect
    act(() => {
      vv.height = 508
      vv.dispatchEvent(new Event("resize"))
    })
    act(() => {
      field.dispatchEvent(new FocusEvent("focusin", { bubbles: true }))
    })
    expect(box.scrollTop).toBe(0)
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(box.scrollTop).toBe(500 - (508 - 88))
    vi.useRealTimers()
  })
})
