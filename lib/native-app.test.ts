import { afterEach, describe, expect, it, vi } from "vitest"
import {
  NATIVE_APP_SCRIPT,
  nativePlatform,
  nativePlatformFromUserAgent,
  reportRefreshDone,
  trackNetworkActivity,
  waitForNetworkIdle,
} from "@/lib/native-app"

const chrome = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36"

function runScript(userAgent: string) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent)
  new Function(NATIVE_APP_SCRIPT)()
}

afterEach(() => {
  vi.restoreAllMocks()
  document.documentElement.removeAttribute("data-native-app")
  document.head.innerHTML = ""
})

describe("nativePlatformFromUserAgent", () => {
  it("recognises the app on both phones", () => {
    expect(nativePlatformFromUserAgent(`${chrome} MatrozkeresoApp/android`)).toBe("android")
    expect(nativePlatformFromUserAgent(`${chrome} MatrozkeresoApp/android MatrozkeresoTest`)).toBe("android")
    expect(nativePlatformFromUserAgent("Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 MatrozkeresoApp/ios")).toBe("ios")
  })

  it("is null in a browser", () => {
    expect(nativePlatformFromUserAgent(chrome)).toBeNull()
  })
})

describe("NATIVE_APP_SCRIPT", () => {
  it("marks the page and extends the viewport to the edges in the app", () => {
    document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1">'
    runScript(`${chrome} MatrozkeresoApp/android`)
    expect(document.documentElement.dataset.nativeApp).toBe("android")
    expect(nativePlatform()).toBe("android")
    expect(document.querySelector('meta[name="viewport"]')?.getAttribute("content")).toBe(
      "width=device-width, initial-scale=1, viewport-fit=cover",
    )
  })

  it("sets the viewport later if the meta tag comes after the script", () => {
    runScript(`${chrome} MatrozkeresoApp/ios`)
    document.head.innerHTML = '<meta name="viewport" content="width=device-width">'
    document.dispatchEvent(new Event("DOMContentLoaded"))
    expect(document.querySelector('meta[name="viewport"]')?.getAttribute("content")).toBe("width=device-width, viewport-fit=cover")
  })

  it("changes nothing in a browser", () => {
    document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1">'
    runScript(chrome)
    expect(document.documentElement.hasAttribute("data-native-app")).toBe(false)
    expect(nativePlatform()).toBeNull()
    expect(document.querySelector('meta[name="viewport"]')?.getAttribute("content")).toBe("width=device-width, initial-scale=1")
  })
})

describe("waitForNetworkIdle", () => {
  it("waits for the minimum time, then for the requests to settle", async () => {
    vi.useFakeTimers()
    try {
      const activity = { pending: 1, lastChange: Date.now() }
      let done = false
      void waitForNetworkIdle(activity, { minMs: 700, quietMs: 300, maxMs: 7000 }).then(() => (done = true))

      await vi.advanceTimersByTimeAsync(1500)
      expect(done).toBe(false) // még fut egy kérés

      activity.pending = 0
      activity.lastChange = Date.now()
      await vi.advanceTimersByTimeAsync(200)
      expect(done).toBe(false) // még nem volt elég csend
      await vi.advanceTimersByTimeAsync(300)
      expect(done).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it("gives up after the maximum time", async () => {
    vi.useFakeTimers()
    try {
      const activity = { pending: 1, lastChange: Date.now() }
      let done = false
      void waitForNetworkIdle(activity, { minMs: 700, quietMs: 300, maxMs: 7000 }).then(() => (done = true))
      await vi.advanceTimersByTimeAsync(6900)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(200)
      expect(done).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("trackNetworkActivity", () => {
  it("counts the requests in flight", async () => {
    let finish: (value: Response) => void = () => {}
    const original = vi.fn(() => new Promise<Response>((resolve) => (finish = resolve)))
    vi.stubGlobal("fetch", original)
    window.fetch = original as unknown as typeof window.fetch
    const activity = trackNetworkActivity()
    expect(activity.pending).toBe(0)

    const request = window.fetch("/x")
    expect(activity.pending).toBe(1)
    finish(new Response("ok"))
    await request
    expect(activity.pending).toBe(0)
  })
})

describe("reportRefreshDone", () => {
  it("tells the app that the refresh is over", () => {
    const nativePromise = vi.fn(() => Promise.resolve())
    ;(window as unknown as { Capacitor: unknown }).Capacitor = { nativePromise }
    reportRefreshDone()
    expect(nativePromise).toHaveBeenCalledWith("PullRefresh", "done", {})
    delete (window as unknown as { Capacitor?: unknown }).Capacitor
  })

  it("does nothing in a browser", () => {
    expect(() => reportRefreshDone()).not.toThrow()
  })
})
