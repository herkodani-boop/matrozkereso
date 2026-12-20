"use client"

import { useEffect } from "react"

// iPhone-on (Safari, és a Capacitor-alkalmazás webnézete) a billentyűzet nem kisebbíti az oldalt, csak a látható részt
// (visualViewport) fedi el: a rögzített, teljes képernyős ablaktartó így a billentyűzet alá nyúlik, és a mező, amelyet
// épp írsz, az iOS saját eszköztára (nyilak, pipa) vagy a billentyűzet mögé kerülhet. Amíg a billentyűzet nyitva van, a
// tartó a látható területre zsugorodik: a rövid ablak ott áll újra középre, a magas pedig a látható részben görgethető.
// Ahol a billentyűzet az oldalt is kisebbíti (Android), a két magasság együtt mozog, ott ez nem csinál semmit.
const KEYBOARD_MIN_PX = 80

export function computeKeyboardCover(layoutHeight: number, visibleHeight: number, offsetTop: number, scale: number) {
  if (scale > 1.01) return 0 // összecsippentéssel nagyított oldal: nem billentyűzet
  const covered = layoutHeight - visibleHeight - offsetTop
  return covered >= KEYBOARD_MIN_PX ? covered : 0
}

// Az elem állapotból jön (callback ref + useState), nem useRef-ből: a Portal a tartalmát a saját felcsatolása után
// teszi a DOM-ba, így egy sima ref az effekt első futásakor még üres lenne.
// IDEIGLENES kapcsoló a teszt-appban (components/dialog-debug.tsx).
export const fitDebug = { off: false }

export function useKeyboardFit(el: HTMLElement | null) {
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null
    if (!el || !vv) return

    let timer: ReturnType<typeof setTimeout> | undefined
    const fit = () => {
      const covered = fitDebug.off ? 0 : computeKeyboardCover(window.innerHeight, vv.height, vv.offsetTop, vv.scale)
      if (covered > 0) {
        el.style.setProperty("top", `${vv.offsetTop}px`)
        el.style.setProperty("bottom", "auto")
        el.style.setProperty("height", `${vv.height}px`)
      } else {
        el.style.removeProperty("top")
        el.style.removeProperty("bottom")
        el.style.removeProperty("height")
      }
    }
    // A billentyűzet felnyílása animált: a mezőt utána, ha takarásban van, ugrással (nem sima görgetéssel) hozzuk
    // látható helyre; a sima görgetés az iOS saját görgetésével versengene. A margót a scroll-margin-block adja
    // (app/globals.css), így ami már látszik, ott a scrollIntoView nem csinál semmit.
    const reveal = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement) || !target.matches("input, textarea, select, [contenteditable='true']")) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        fit()
        target.scrollIntoView({ block: "nearest", behavior: "instant" })
      }, 350)
    }
    const onFocusIn = (e: FocusEvent) => reveal(e.target)

    vv.addEventListener("resize", fit)
    vv.addEventListener("scroll", fit)
    el.addEventListener("focusin", onFocusIn)
    fit()
    return () => {
      clearTimeout(timer)
      vv.removeEventListener("resize", fit)
      vv.removeEventListener("scroll", fit)
      el.removeEventListener("focusin", onFocusIn)
      el.style.removeProperty("top")
      el.style.removeProperty("bottom")
      el.style.removeProperty("height")
    }
  }, [el])
}
