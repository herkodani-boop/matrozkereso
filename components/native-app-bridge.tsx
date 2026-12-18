"use client"

import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { Fragment, startTransition, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import {
  APP_REFRESH_EVENT,
  APP_REFRESH_STARTED_EVENT,
  capacitorBridge,
  nativePlatform,
  reportRefreshDone,
  trackNetworkActivity,
  waitForNetworkIdle,
  type NativePlatform,
} from "@/lib/native-app"

// A telefonos alkalmazás és az oldal kapcsolata (lib/native-app.ts). Böngészőben nem csinál semmit.
// - A nyitókép eltűnik, amint az oldal megjelent (különben legfeljebb 5 másodpercig marad, mobile/capacitor.config.ts).
// - Android vissza gombja: előbb a nyitott ablakot vagy lapot zárja be, aztán az előző oldalra lép, a kezdő oldalon
//   pedig a háttérbe teszi az appot (mint a többi alkalmazás).
// - Lehúzásos frissítés: AppRefreshBoundary (lent).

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

// Lehúzásos frissítés. A natív rész (iOS: UIRefreshControl, Android: SwipeRefreshLayout) az APP_REFRESH_EVENT-et küldi;
// ilyenkor a szerveroldali lapok adatai újratöltődnek (router.refresh), a lap tartalma pedig újraindul, így minden
// komponens, ami betöltéskor kér adatot, újra lekéri a sajátját. A fejléc és a csengő az APP_REFRESH_STARTED_EVENT-re
// tölt újra. Nyitott ablaknál, alsó lapnál vagy menünél nem frissít (a bennük lévő szöveg ne vesszen el). Ha a
// lekérdezések lecsendesedtek (de legfeljebb 7 mp után), szól az appnak, hogy a pörgettyű leállhat.
// Az iPhone-on a pörgettyűt az oldal rajzolja: a webnézet a notch alá is kinyúlik, a rendszer saját pörgettyűje oda
// kerülne (vagy nem látszana). A felső sáv (óra, notch) alatt, vízszintesen középen áll. Androidon a natív pörgettyű
// (SwipeRefreshLayout) látszik, ott nem kell.
export function RefreshSpinner({ visible }: { visible: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-refresh-spinner=""
      className={`pointer-events-none fixed left-1/2 z-[60] flex size-10 -translate-x-1/2 items-center justify-center rounded-full bg-card text-foreground shadow-lg ring-1 ring-border transition-opacity duration-200 ${visible ? "opacity-100" : "opacity-0"}`}
      style={{ top: "calc(env(safe-area-inset-top) + 12px)" }}
    >
      <Loader2 className="size-5 animate-spin" />
    </div>
  )
}

export function AppRefreshBoundary({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [generation, setGeneration] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const platform = useNativePlatform()
  const refreshing = useRef(false)

  useEffect(() => {
    if (!nativePlatform()) return
    const activity = trackNetworkActivity()
    const onRefresh = () => {
      if (refreshing.current) return
      if (openOverlay()) {
        reportRefreshDone()
        return
      }
      refreshing.current = true
      setSpinning(nativePlatform() === "ios")
      window.dispatchEvent(new Event(APP_REFRESH_STARTED_EVENT))
      startTransition(() => router.refresh())
      setGeneration((value) => value + 1)
      void waitForNetworkIdle(activity, { minMs: 700, quietMs: 300, maxMs: 7000 }).then(() => {
        refreshing.current = false
        setSpinning(false)
        reportRefreshDone()
      })
    }
    window.addEventListener(APP_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(APP_REFRESH_EVENT, onRefresh)
  }, [router])

  return (
    <>
      <Fragment key={generation}>{children}</Fragment>
      {platform === "ios" && <RefreshSpinner visible={spinning} />}
    </>
  )
}
