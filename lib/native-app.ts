// A telefonos alkalmazás (mobile/, Capacitor) felismerése. Az app a böngészőazonosítójához hozzáfűzi a
// „MatrozkeresoApp/android” vagy „MatrozkeresoApp/ios” jelet (mobile/capacitor.config.ts, appendUserAgent).
//
// A felismerés a lap betöltésekor, a rajzolás előtt fut (NATIVE_APP_SCRIPT a <head>-ben): a <html> elem
// data-native-app attribútumot kap, és a viewport kiér a telefon széléig (viewport-fit=cover). A data-hide-in-app
// jelű elemek az appban nem látszanak (app/globals.css).

export type NativePlatform = "android" | "ios"

const APP_MARK = /MatrozkeresoApp\/(android|ios)/

export function nativePlatformFromUserAgent(userAgent: string): NativePlatform | null {
  const match = APP_MARK.exec(userAgent)
  return match ? (match[1] as NativePlatform) : null
}

// A lap kliensoldalán: melyik telefonos appban fut, vagy null, ha böngészőben.
export function nativePlatform(): NativePlatform | null {
  if (typeof document === "undefined") return null
  const value = document.documentElement.dataset.nativeApp
  return value === "android" || value === "ios" ? value : null
}

// A <head>-be kerülő, a rajzolás előtt lefutó szkript. A viewport meta elem a Next.js-nél a szkript előtt vagy után
// is jöhet, ezért ha még nincs meg, a DOM betöltése után is beállítja.
export const NATIVE_APP_SCRIPT = `(function(){try{var m=${APP_MARK.toString()}.exec(navigator.userAgent);if(!m)return;document.documentElement.setAttribute("data-native-app",m[1]);var f=function(){var v=document.querySelector('meta[name="viewport"]');if(!v)return false;if(!/viewport-fit/.test(v.content))v.setAttribute("content",v.content+", viewport-fit=cover");return true};if(!f())document.addEventListener("DOMContentLoaded",f)}catch(e){}})()`

// A Capacitor natív hídja (az app tölti be a lapba). Külön csomag nélkül, közvetlenül hívjuk.
type CapacitorBridge = {
  nativePromise?: (plugin: string, method: string, options?: Record<string, unknown>) => Promise<unknown>
  addListener?: (plugin: string, event: string, callback: (data: unknown) => void) => { remove: () => Promise<void> }
  isPluginAvailable?: (plugin: string) => boolean
}

export function capacitorBridge(): CapacitorBridge | null {
  if (typeof window === "undefined") return null
  return (window as unknown as { Capacitor?: CapacitorBridge }).Capacitor ?? null
}

// Megvan-e a natív bővítmény ebben az építésben (a régebbi appokban az újabbak még nincsenek).
export function nativePluginAvailable(plugin: string): boolean {
  return capacitorBridge()?.isPluginAvailable?.(plugin) === true
}

// A tesztépítés (Matrózkereső Teszt) a böngészőazonosítóba a „MatrozkeresoTest” jelet is beírja.
export function nativeAppIsTest(): boolean {
  return typeof navigator !== "undefined" && /MatrozkeresoTest/.test(navigator.userAgent)
}

// Lehúzásos frissítés (a natív rész: mobile/ios/App/App/AppViewController.swift, mobile/android/.../MainActivity.java).
// Az app a lehúzásra ezt az eseményt küldi az oldalnak; az oldal frissít, és a PullRefresh.done híváson át szól
// vissza, hogy a pörgettyű leállhat (különben az app maga is leállítja pár másodperc után).
export const APP_REFRESH_EVENT = "app:refresh"
// Ezt az AppRefreshBoundary küldi, ha tényleg frissít (nincs nyitott ablak): a lapon kívüli részek (fejléc, csengő)
// erre töltenek újra. A lap tartalma ilyenkor újraindul.
export const APP_REFRESH_STARTED_EVENT = "app:refresh-started"

export function reportRefreshDone() {
  capacitorBridge()?.nativePromise?.("PullRefresh", "done", {})?.catch(() => {})
}

// A folyamatban lévő lekérdezések számlálója: ebből tudjuk, mikor ért véget a frissítés. Csak az appban kapcsoljuk be.
export type NetworkActivity = { pending: number; lastChange: number }

let networkActivity: NetworkActivity | null = null

export function trackNetworkActivity(): NetworkActivity {
  if (networkActivity) return networkActivity
  const state: NetworkActivity = { pending: 0, lastChange: Date.now() }
  networkActivity = state
  const original = window.fetch.bind(window)
  window.fetch = (...args) => {
    state.pending += 1
    state.lastChange = Date.now()
    return original(...args).finally(() => {
      state.pending -= 1
      state.lastChange = Date.now()
    })
  }
  return state
}

// Vár, amíg a lekérdezések lecsendesednek: legalább minMs-ig (hogy a frissítés elinduljon), utána amíg nincs
// folyamatban lévő kérés és quietMs ideje nem volt új; legfeljebb maxMs-ig.
export function waitForNetworkIdle(
  activity: NetworkActivity,
  { minMs, quietMs, maxMs }: { minMs: number; quietMs: number; maxMs: number },
): Promise<void> {
  const start = Date.now()
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      const now = Date.now()
      const elapsed = now - start
      const quiet = activity.pending <= 0 && now - activity.lastChange >= quietMs
      if (elapsed >= maxMs || (elapsed >= minMs && quiet)) {
        clearInterval(timer)
        resolve()
      }
    }, 100)
  })
}
