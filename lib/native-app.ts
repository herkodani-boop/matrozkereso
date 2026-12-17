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
}

export function capacitorBridge(): CapacitorBridge | null {
  if (typeof window === "undefined") return null
  return (window as unknown as { Capacitor?: CapacitorBridge }).Capacitor ?? null
}
