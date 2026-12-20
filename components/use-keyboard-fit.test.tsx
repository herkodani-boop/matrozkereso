// @vitest-environment jsdom
import { act, render } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { computeKeyboardCover, useKeyboardFit } from "@/components/use-keyboard-fit"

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

  it("billentyűzettel a tartót a látható területre zsugorítja, nélküle visszaadja", () => {
    const { getByTestId } = render(<Box />)
    const box = getByTestId("box")
    expect(box.style.height).toBe("")
    act(() => {
      vv.height = 508
      vv.dispatchEvent(new Event("resize"))
    })
    expect(box.style.height).toBe("508px")
    expect(box.style.top).toBe("0px")
    expect(box.style.bottom).toBe("auto")
    act(() => {
      vv.height = 844
      vv.dispatchEvent(new Event("resize"))
    })
    expect(box.style.height).toBe("")
    expect(box.style.top).toBe("")
  })

  it("a mezőre fókuszálva kis késéssel látható helyre görget", () => {
    vi.useFakeTimers()
    const { getByTestId } = render(<Box />)
    const field = getByTestId("field")
    field.scrollIntoView = vi.fn()
    act(() => {
      field.dispatchEvent(new FocusEvent("focusin", { bubbles: true }))
    })
    expect(field.scrollIntoView).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(field.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "instant" })
    vi.useRealTimers()
  })
})
