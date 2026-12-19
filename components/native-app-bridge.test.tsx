import { act, render, screen } from "@testing-library/react"
import { useEffect, useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { AppRefreshBoundary, handleBackButton } from "@/components/native-app-bridge"
import { APP_REFRESH_EVENT, APP_REFRESH_STARTED_EVENT } from "@/lib/native-app"

const refresh = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }))

// A jsdom nem számol elrendezést; a látható elemnek legyen egy téglalapja.
function visible(element: HTMLElement) {
  element.getClientRects = () => [new DOMRect(0, 0, 100, 100)] as unknown as DOMRectList
  return element
}

afterEach(() => {
  document.body.innerHTML = ""
})

describe("handleBackButton", () => {
  it("closes an open dialog first, then goes back", () => {
    const dialog = visible(document.createElement("div"))
    dialog.setAttribute("role", "dialog")
    document.body.append(dialog)
    const escapes = vi.fn()
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        escapes()
        dialog.remove()
      }
    })
    const actions = { back: vi.fn(), minimize: vi.fn() }

    handleBackButton(true, actions)
    expect(escapes).toHaveBeenCalledTimes(1)
    expect(actions.back).not.toHaveBeenCalled()

    handleBackButton(true, actions)
    expect(actions.back).toHaveBeenCalledTimes(1)
  })

  it("goes back anyway if the overlay ignores Escape", () => {
    const menu = visible(document.createElement("div"))
    menu.setAttribute("role", "menu")
    document.body.append(menu)
    const actions = { back: vi.fn(), minimize: vi.fn() }

    handleBackButton(true, actions)
    expect(actions.back).not.toHaveBeenCalled()
    handleBackButton(true, actions)
    expect(actions.back).toHaveBeenCalledTimes(1)
  })

  it("ignores hidden and closing overlays", () => {
    const closing = visible(document.createElement("div"))
    closing.setAttribute("role", "dialog")
    closing.setAttribute("data-closed", "")
    const hidden = document.createElement("div")
    hidden.setAttribute("role", "listbox")
    document.body.append(closing, hidden)
    const actions = { back: vi.fn(), minimize: vi.fn() }

    handleBackButton(true, actions)
    expect(actions.back).toHaveBeenCalledTimes(1)
  })

  it("puts the app in the background on the first page", () => {
    const actions = { back: vi.fn(), minimize: vi.fn() }
    handleBackButton(false, actions)
    expect(actions.minimize).toHaveBeenCalledTimes(1)
    expect(actions.back).not.toHaveBeenCalled()
  })
})

describe("AppRefreshBoundary", () => {
  const nativePromise = vi.fn(() => Promise.resolve())
  let mounts = 0

  // Betöltéskor „adatot kér”, mint a lapok.
  function Page() {
    const [value] = useState(() => ++mounts)
    useEffect(() => {}, [])
    return <p>lap {value}</p>
  }

  beforeEach(() => {
    mounts = 0
    refresh.mockClear()
    nativePromise.mockClear()
    document.documentElement.dataset.nativeApp = "ios"
    ;(window as unknown as { Capacitor: unknown }).Capacitor = { nativePromise }
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    delete document.documentElement.dataset.nativeApp
    delete (window as unknown as { Capacitor?: unknown }).Capacitor
  })

  it("reloads the page content, then tells the app", async () => {
    const started = vi.fn()
    window.addEventListener(APP_REFRESH_STARTED_EVENT, started)
    render(<AppRefreshBoundary><Page /></AppRefreshBoundary>)
    expect(screen.getByText("lap 1")).toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event(APP_REFRESH_EVENT))
    })
    expect(screen.getByText("lap 2")).toBeInTheDocument()
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(started).toHaveBeenCalledTimes(1)
    expect(nativePromise).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200)
    })
    expect(nativePromise).toHaveBeenCalledWith("PullRefresh", "done", {})
    window.removeEventListener(APP_REFRESH_STARTED_EVENT, started)
  })

  it("shows the spinner on the iPhone while refreshing, and hides it afterwards", async () => {
    render(<AppRefreshBoundary><Page /></AppRefreshBoundary>)
    const spinner = document.querySelector("[data-refresh-spinner]")
    expect(spinner).toHaveClass("opacity-0")
    act(() => {
      window.dispatchEvent(new Event(APP_REFRESH_EVENT))
    })
    expect(document.querySelector("[data-refresh-spinner]")).toHaveClass("opacity-100")
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200)
    })
    expect(document.querySelector("[data-refresh-spinner]")).toHaveClass("opacity-0")
  })

  it("leaves the spinner to the system on Android", () => {
    document.documentElement.dataset.nativeApp = "android"
    render(<AppRefreshBoundary><Page /></AppRefreshBoundary>)
    expect(document.querySelector("[data-refresh-spinner]")).toBeNull()
  })

  it("does not refresh while a dialog is open", () => {
    const dialog = visible(document.createElement("div"))
    dialog.setAttribute("role", "dialog")
    document.body.append(dialog)
    render(<AppRefreshBoundary><Page /></AppRefreshBoundary>)

    act(() => {
      window.dispatchEvent(new Event(APP_REFRESH_EVENT))
    })
    expect(screen.getByText("lap 1")).toBeInTheDocument()
    expect(refresh).not.toHaveBeenCalled()
    expect(nativePromise).toHaveBeenCalledWith("PullRefresh", "done", {})
  })

  it("ignores the event in a browser", () => {
    delete document.documentElement.dataset.nativeApp
    render(<AppRefreshBoundary><Page /></AppRefreshBoundary>)
    act(() => {
      window.dispatchEvent(new Event(APP_REFRESH_EVENT))
    })
    expect(screen.getByText("lap 1")).toBeInTheDocument()
    expect(refresh).not.toHaveBeenCalled()
  })
})
