"use client"

import { useEffect, useSyncExternalStore } from "react"
import { capacitorBridge, nativePlatform, type NativePlatform } from "@/lib/native-app"

// A telefonos alkalmazás és az oldal kapcsolata (lib/native-app.ts). Böngészőben nem csinál semmit.
// - A nyitókép eltűnik, amint az oldal megjelent (különben legfeljebb 5 másodpercig marad, mobile/capacitor.config.ts).
// - Android vissza gombja: előbb a nyitott ablakot vagy lapot zárja be, aztán az előző oldalra lép, a kezdő oldalon
//   pedig a háttérbe teszi az appot (mint a többi alkalmazás).

// Ami a vissza gombra előbb bezárul: ablakok, alulról nyíló lapok, menük, legördülő listák.
const OVERLAY_SELECTOR = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'

export function openOverlay(root: ParentNode = document): Element | null {
  for (const element of root.querySelectorAll(OVERLAY_SELECTOR)) {
    if (element.hasAttribute("data-closed") || element.closest("[hidden]")) continue
    if (element.getClientRects().length === 0) continue
    return element
  }
  return null
}

// Az előző lenyomáskor Escape-pel zárni próbált elem: ha a következő lenyomásra is nyitva van (nem reagált az
// Escape-re), a gomb már lépjen vissza, hogy senki ne ragadjon bent.
let lastEscaped: Element | null = null

export function handleBackButton(canGoBack: boolean, actions: { back: () => void; minimize: () => void }) {
  const overlay = openOverlay()
  if (overlay && overlay !== lastEscaped) {
    lastEscaped = overlay
    const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }))
    return
  }
  lastEscaped = null
  if (canGoBack) actions.back()
  else actions.minimize()
}

// A komponensben: melyik telefonos appban fut az oldal (null: böngészőben, és a szerveren is).
const noSubscription = () => () => {}
export function useNativePlatform(): NativePlatform | null {
  return useSyncExternalStore(noSubscription, nativePlatform, () => null)
}

export function NativeAppBridge() {
  useEffect(() => {
    const platform = nativePlatform()
    const bridge = capacitorBridge()
    if (!platform || !bridge?.nativePromise) return

    bridge.nativePromise("SplashScreen", "hide", {}).catch(() => {})

    if (platform !== "android" || !bridge.addListener) return
    const listener = bridge.addListener("App", "backButton", (data) => {
      const canGoBack = Boolean((data as { canGoBack?: boolean } | null)?.canGoBack)
      handleBackButton(canGoBack, {
        back: () => window.history.back(),
        minimize: () => void bridge.nativePromise?.("App", "minimizeApp", {}).catch(() => {}),
      })
    })
    return () => void listener.remove()
  }, [])

  return null
}
