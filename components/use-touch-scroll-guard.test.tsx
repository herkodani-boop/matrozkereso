// @vitest-environment jsdom
import { render } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { canScrollHorizontally, canScrollVertically, hasScrollableAncestor, useTouchScrollGuard } from "@/components/use-touch-scroll-guard"

function metrics(node: HTMLElement, m: { scrollHeight: number; clientHeight: number; scrollTop: number }) {
  Object.defineProperty(node, "scrollHeight", { configurable: true, value: m.scrollHeight })
  Object.defineProperty(node, "clientHeight", { configurable: true, value: m.clientHeight })
  Object.defineProperty(node, "scrollTop", { configurable: true, writable: true, value: m.scrollTop })
}

function Tree() {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  useTouchScrollGuard(root)
  return (
    <div data-testid="root" ref={setRoot} style={{ overflowY: "auto" }}>
      <div data-testid="inner" style={{ overflowY: "auto" }}>
        <span data-testid="leaf">x</span>
      </div>
    </div>
  )
}

function touch(target: Element, type: string, x: number, y: number) {
  const event = new Event(type, { bubbles: true, cancelable: true }) as Event & { touches: unknown[] }
  event.touches = type === "touchend" ? [] : [{ clientX: x, clientY: y }]
  target.dispatchEvent(event)
  return event
}

describe("canScrollVertically", () => {
  it("csak görgethető elemen, és csak ahol van még hova", () => {
    const box = document.createElement("div")
    box.style.overflowY = "auto"
    metrics(box, { scrollHeight: 600, clientHeight: 400, scrollTop: 0 })
    expect(canScrollVertically(box, 10)).toBe(false) // a tetején lefelé húzva nincs mit
    expect(canScrollVertically(box, -10)).toBe(true)
    metrics(box, { scrollHeight: 600, clientHeight: 400, scrollTop: 200 })
    expect(canScrollVertically(box, -10)).toBe(false) // a végén
    expect(canScrollVertically(box, 10)).toBe(true)
    metrics(box, { scrollHeight: 400, clientHeight: 400, scrollTop: 0 })
    expect(canScrollVertically(box, -10)).toBe(false) // nem túlcsorduló
    // A jsdom gyorsítótárazza a számított stílust, ezért a nem görgethető esethez új elem kell.
    const hidden = document.createElement("div")
    hidden.style.overflowY = "hidden"
    metrics(hidden, { scrollHeight: 600, clientHeight: 400, scrollTop: 100 })
    expect(canScrollVertically(hidden, -10)).toBe(false)
  })
})

describe("canScrollHorizontally", () => {
  it("csak az oldalra tényleg görgethető sor, és csak ahol van még hova", () => {
    const row = document.createElement("div")
    row.style.overflowX = "auto"
    Object.defineProperty(row, "scrollWidth", { configurable: true, value: 800 })
    Object.defineProperty(row, "clientWidth", { configurable: true, value: 400 })
    Object.defineProperty(row, "scrollLeft", { configurable: true, writable: true, value: 0 })
    expect(canScrollHorizontally(row, -20)).toBe(true) // balra húzva a sor a vége felé megy
    expect(canScrollHorizontally(row, 20)).toBe(false) // az elején jobbra nincs hova
    const hidden = document.createElement("div")
    hidden.style.overflowX = "hidden"
    Object.defineProperty(hidden, "scrollWidth", { configurable: true, value: 800 })
    Object.defineProperty(hidden, "clientWidth", { configurable: true, value: 400 })
    expect(canScrollHorizontally(hidden, -20)).toBe(false)
  })
})

describe("useTouchScrollGuard", () => {
  it("a nem görgethető ablakon megállítja a függőleges mozdulatot (a háttér nem mozdul)", () => {
    const { getByTestId } = render(<Tree />)
    metrics(getByTestId("root"), { scrollHeight: 400, clientHeight: 400, scrollTop: 0 })
    metrics(getByTestId("inner"), { scrollHeight: 100, clientHeight: 100, scrollTop: 0 })
    const leaf = getByTestId("leaf")
    touch(leaf, "touchstart", 100, 300)
    expect(touch(leaf, "touchmove", 100, 260).defaultPrevented).toBe(true)
    expect(touch(leaf, "touchmove", 100, 330).defaultPrevented).toBe(true)
  })

  it("a görgethető ablakot a végein kivéve hagyja görgetni, a határon megállítja", () => {
    const { getByTestId } = render(<Tree />)
    const root = getByTestId("root")
    metrics(getByTestId("inner"), { scrollHeight: 100, clientHeight: 100, scrollTop: 0 })
    const leaf = getByTestId("leaf")
    metrics(root, { scrollHeight: 900, clientHeight: 400, scrollTop: 0 })
    touch(leaf, "touchstart", 100, 300)
    expect(touch(leaf, "touchmove", 100, 260).defaultPrevented).toBe(false) // felfelé húzva a tartalom lefelé megy: van még
    expect(touch(leaf, "touchmove", 100, 300).defaultPrevented).toBe(true) // lefelé húzva a tetején nincs hova
    metrics(root, { scrollHeight: 900, clientHeight: 400, scrollTop: 500 })
    expect(touch(leaf, "touchmove", 100, 260).defaultPrevented).toBe(true) // a végén felfelé húzva nincs hova
  })

  it("a belső görgethető lista görgethető marad, az oldalra húzást megállítja, ha nincs oldalra görgethető elem", () => {
    const { getByTestId } = render(<Tree />)
    metrics(getByTestId("root"), { scrollHeight: 400, clientHeight: 400, scrollTop: 0 })
    metrics(getByTestId("inner"), { scrollHeight: 800, clientHeight: 200, scrollTop: 100 })
    const leaf = getByTestId("leaf")
    touch(leaf, "touchstart", 100, 300)
    expect(touch(leaf, "touchmove", 100, 260).defaultPrevented).toBe(false)
    expect(touch(leaf, "touchmove", 100, 330).defaultPrevented).toBe(false)
    touch(leaf, "touchstart", 100, 300)
    metrics(getByTestId("inner"), { scrollHeight: 100, clientHeight: 100, scrollTop: 0 })
    expect(touch(leaf, "touchmove", 160, 302).defaultPrevented).toBe(true) // vízszintes: nincs oldalra görgethető elem
  })

  it("hasScrollableAncestor a tartónál megáll", () => {
    const { getByTestId } = render(<Tree />)
    const root = getByTestId("root")
    metrics(root, { scrollHeight: 900, clientHeight: 400, scrollTop: 0 })
    expect(hasScrollableAncestor(getByTestId("leaf"), root, -5)).toBe(true)
    expect(hasScrollableAncestor(getByTestId("leaf"), root, 5)).toBe(false)
  })
})
