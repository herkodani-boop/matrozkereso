import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

// A késleltetés állapota modulszintű (egymás utáni vázak között él), ezért minden próba friss modult kap.
async function frame() {
  vi.resetModules()
  return (await import("@/components/loading-frame")).LoadingFrame
}

describe("LoadingFrame", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-18T10:00:00Z"))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it("hides a new skeleton for 300 ms so a quick load does not flash it, but keeps its place", async () => {
    const LoadingFrame = await frame()
    render(<LoadingFrame>váz</LoadingFrame>)

    const box = screen.getByText("váz").closest("[aria-busy]") as HTMLElement
    expect(box).toHaveClass("skeleton-delayed")
    expect(box.style.animationDelay).toBe("300ms")
    expect(box).toHaveAttribute("aria-busy", "true")
    expect(screen.getByText("Betöltés…")).toHaveClass("sr-only")
  })

  it("continues the delay for the next skeleton instead of restarting it", async () => {
    const LoadingFrame = await frame()
    const first = render(<LoadingFrame>első</LoadingFrame>)
    vi.setSystemTime(Date.now() + 120)

    // Az oldal-váz cseréje: az első még látszik, mikor a második megjelenik.
    first.rerender(
      <>
        <LoadingFrame>első</LoadingFrame>
        <LoadingFrame>második</LoadingFrame>
      </>,
    )
    expect((screen.getByText("második").closest("[aria-busy]") as HTMLElement).style.animationDelay).toBe("180ms")
  })

  it("shows the next skeleton at once when the first one has been visible long enough", async () => {
    const LoadingFrame = await frame()
    const first = render(<LoadingFrame>első</LoadingFrame>)
    vi.setSystemTime(Date.now() + 500)

    first.rerender(
      <>
        <LoadingFrame>első</LoadingFrame>
        <LoadingFrame>második</LoadingFrame>
      </>,
    )
    const second = screen.getByText("második").closest("[aria-busy]") as HTMLElement
    expect(second).not.toHaveClass("skeleton-delayed")
    expect(second.style.animationDelay).toBe("")
  })

  it("starts a new delay when the previous skeleton went away a while ago", async () => {
    const LoadingFrame = await frame()
    const first = render(<LoadingFrame>első</LoadingFrame>)
    first.unmount()
    vi.setSystemTime(Date.now() + 2000)

    render(<LoadingFrame>másik oldal</LoadingFrame>)
    expect((screen.getByText("másik oldal").closest("[aria-busy]") as HTMLElement).style.animationDelay).toBe("300ms")
  })
})
