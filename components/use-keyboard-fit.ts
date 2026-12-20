"use client"

import { useEffect } from "react"

// iPhone-on (Safari, és a Capacitor-alkalmazás webnézete) a billentyűzet nem kisebbíti az oldalt, csak a látható részt
// (visualViewport) fedi el: a rögzített, teljes képernyős ablaktartó így a billentyűzet alá nyúlik, és a mező, amelyet
// épp írsz, az iOS saját eszköztára (nyilak, pipa) vagy a billentyűzet mögé kerülhet.
//
// A tartó helyét és méretét NEM írjuk át: 2026-12-20-án iPhone-on a top/height átírásától a billentyűzet alatt megszűnt a
// tartó görgethetősége (a pipa megnyomásáig). Helyette csak alsó belső margót adunk a billentyűzet magasságával (így a
// rövid ablak a látható részben áll középen, a magasnak pedig van hova görgetnie), és a fókuszba kerülő mezőt kézzel
// görgetjük a látható rész alsó széle fölé. A margó csak a billentyűzet fel- és lecsukásakor változik, görgetéskor nem.
// Ahol a billentyűzet az oldalt is kisebbíti (Android), a két magasság együtt mozog, ott ez nem csinál semmit.
const KEYBOARD_MIN_PX = 80
// A fókuszba kerülő mező alja ennyivel marad a látható rész alja fölött (iOS-eszköztár ~56 px + levegő).
const CLEARANCE_PX = 88
const TOP_GAP_PX = 12

export function computeKeyboardCover(layoutHeight: number, visibleHeight: number, offsetTop: number, scale: number) {
  if (scale > 1.01) return 0 // összecsippentéssel nagyított oldal: nem billentyűzet
  const covered = layoutHeight - visibleHeight - offsetTop
  return covered >= KEYBOARD_MIN_PX ? covered : 0
}

// Mennyit kell a tartót görgetni (pozitív: lefelé, a tartalom felfelé megy), hogy a mező a látható sávban legyen.
// Mind a mező, mind a látható sáv a layout viewporthoz képest értendő (getBoundingClientRect, visualViewport.offsetTop).
export function revealDelta(fieldTop: number, fieldBottom: number, visibleTop: number, visibleBottom: number) {
  const bottomLimit = visibleBottom - CLEARANCE_PX
  if (fieldBottom > bottomLimit) return Math.min(fieldBottom - bottomLimit, fieldTop - (visibleTop + TOP_GAP_PX))
  if (fieldTop < visibleTop + TOP_GAP_PX) return fieldTop - (visibleTop + TOP_GAP_PX)
  return 0
}

// IDEIGLENES kapcsoló a teszt-appban (components/dialog-debug.tsx).
export const fitDebug = { off: false }

// Az elem állapotból jön (callback ref + useState), nem useRef-ből: a Portal a tartalmát a saját felcsatolása után
// teszi a DOM-ba, így egy sima ref az effekt első futásakor még üres lenne.
export function useKeyboardFit(el: HTMLElement | null) {
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null
    if (!el || !vv) return

    let timer: ReturnType<typeof setTimeout> | undefined
    const pad = () => {
      const covered = fitDebug.off ? 0 : computeKeyboardCover(window.innerHeight, vv.height, vv.offsetTop, vv.scale)
      const value = covered > 0 ? `calc(${covered}px + 1rem)` : ""
      if ((el.style.paddingBottom || "") === value) return
      if (value) el.style.setProperty("padding-bottom", value)
      else el.style.removeProperty("padding-bottom")
    }
    const reveal = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement) || !target.matches("input, textarea, select, [contenteditable='true']")) return
      clearTimeout(timer)
      // A billentyűzet felnyílása animált: utána igazítunk, ugrással (a sima görgetés az iOS sajátjával versengene).
      timer = setTimeout(() => {
        pad()
        if (fitDebug.off) return
        const rect = target.getBoundingClientRect()
        const delta = revealDelta(rect.top, rect.bottom, vv.offsetTop, vv.offsetTop + vv.height)
        if (delta !== 0) el.scrollTop += delta
      }, 350)
    }
    const onFocusIn = (e: FocusEvent) => reveal(e.target)

    vv.addEventListener("resize", pad)
    el.addEventListener("focusin", onFocusIn)
    pad()
    return () => {
      clearTimeout(timer)
      vv.removeEventListener("resize", pad)
      el.removeEventListener("focusin", onFocusIn)
      el.style.removeProperty("padding-bottom")
    }
  }, [el])
}
