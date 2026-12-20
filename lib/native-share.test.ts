import { afterEach, describe, expect, it, vi } from "vitest"
import { canShareLink, nativeShareAvailable, shareLink } from "@/lib/native-share"

const data = { title: "Cím", text: "Szöveg", url: "https://www.matrozkereso.com/hirdetes/1" }

type Win = { Capacitor?: unknown }

function inApp(nativePromise: (plugin: string, method: string, options?: Record<string, unknown>) => Promise<unknown>, plugins = ["Share"]) {
  document.documentElement.setAttribute("data-native-app", "android")
  ;(window as unknown as Win).Capacitor = { nativePromise, isPluginAvailable: (name: string) => plugins.includes(name) }
}

function setNavigatorShare(share: unknown) {
  Object.defineProperty(navigator, "share", { value: share, configurable: true, writable: true })
}

afterEach(() => {
  document.documentElement.removeAttribute("data-native-app")
  delete (window as unknown as Win).Capacitor
  Reflect.deleteProperty(navigator, "share")
  vi.restoreAllMocks()
})

describe("nativeShareAvailable / canShareLink", () => {
  it("is false in a browser without share support", () => {
    expect(nativeShareAvailable()).toBe(false)
    expect(canShareLink()).toBe(false)
  })

  it("is true in the app only when the build has the Share plugin", () => {
    inApp(vi.fn(), ["App"])
    expect(nativeShareAvailable()).toBe(false)
    inApp(vi.fn(), ["Share"])
    expect(nativeShareAvailable()).toBe(true)
    expect(canShareLink()).toBe(true)
  })

  it("needs a touch screen for navigator.share in a browser", () => {
    setNavigatorShare(vi.fn())
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia
    expect(canShareLink()).toBe(false)
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia
    expect(canShareLink()).toBe(true)
  })
})

describe("shareLink", () => {
  it("uses the native plugin in the app", async () => {
    const nativePromise = vi.fn().mockResolvedValue({ activityType: "" })
    inApp(nativePromise)
    expect(await shareLink(data)).toBe(true)
    expect(nativePromise).toHaveBeenCalledWith("Share", "share", { ...data, dialogTitle: data.title })
  })

  it("treats closing the native sheet as fine", async () => {
    inApp(vi.fn().mockRejectedValue({ message: "Share canceled" }))
    expect(await shareLink(data)).toBe(true)
  })

  it("falls back to navigator.share, then to false, when the plugin fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    inApp(vi.fn().mockRejectedValue({ message: "Unsupported url" }))
    expect(await shareLink(data)).toBe(false)
    const share = vi.fn().mockResolvedValue(undefined)
    setNavigatorShare(share)
    expect(await shareLink(data)).toBe(true)
    expect(share).toHaveBeenCalledWith(data)
  })

  it("uses navigator.share in a browser and treats an abort as fine", async () => {
    setNavigatorShare(vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")))
    expect(await shareLink(data)).toBe(true)
    setNavigatorShare(vi.fn().mockRejectedValue(new DOMException("nope", "NotAllowedError")))
    expect(await shareLink(data)).toBe(false)
  })

  it("is false where there is no share at all (the caller copies the link)", async () => {
    expect(await shareLink(data)).toBe(false)
  })
})
