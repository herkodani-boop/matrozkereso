"use client"

import { useEffect } from "react"

// A rövid, középre tett ablakot (például a hajótörlés megerősítését) iPhone-on a billentyűzet eltakarja: a beviteli mező
// alá kerül, és mivel az ablak elfér a tartóban, nincs mit görgetni. Ez a hook csak az ablakot tolja feljebb (CSS
// `translate`), amíg a billentyűzet nyitva van. A görgető tartóhoz (méret, margó, scrollTop) szándékosan NEM nyúl:
// 2026-12-20/21-én iPhone-on az mindhárom változatban megszüntette a görgetést (memória: dialog-placement).

const GAP = 12 // ennyi hely marad a billentyűzet (eszköztár) fölött és a képernyő tetején
const KEYBOARD_MIN = 120 // ennél kisebb magasságcsökkenés nem billentyűzet (például a böngésző sávja)

type Box = { top: number; bottom: number }

// Mennyivel kell feljebb tolni az ablakot. A mezőnek mindenképp látszania kell; ha belefér, az ablak alja (a gombok)
// is, de a mező teteje nem csúszhat a látható rész fölé. A dobozok eltolás nélküli helyzetben értendők.
export function keyboardLift(field: Box, popup: Box, visibleTop: number, visibleBottom: number): number {
  const top = visibleTop + GAP
  const bottom = visibleBottom - GAP
  const forField = Math.max(0, field.bottom - bottom)
  const forPopup = Math.max(0, popup.bottom - bottom)
  const roomAboveField = Math.max(0, field.top - top)
  return Math.round(Math.max(forField, Math.min(forPopup, roomAboveField)))
}

const isTextField = (node: Element | null): node is HTMLElement =>
  node instanceof HTMLTextAreaElement ||
  (node instanceof HTMLInputElement && !["button", "checkbox", "radio", "range", "submit", "reset", "file", "color"].includes(node.type))

export function useKeyboardLift(viewport: HTMLElement | null, enabled = true) {
  useEffect(() => {
    const vv = typeof window === "undefined" ? null : window.visualViewport
    if (!viewport || !enabled || !vv) return
    let frame = 0

    const apply = (next: number, popup: HTMLElement) => {
      popup.style.translate = next ? `0 ${-next}px` : ""
    }

    const update = () => {
      frame = 0
      const popup = viewport.querySelector<HTMLElement>('[data-slot="dialog-content"]')
      if (!popup) return
      const field = document.activeElement
      // iPhone-on a billentyűzet csak a visualViewportot szűkíti, az elrendezés magassága marad.
      const keyboardOpen = Math.max(window.innerHeight, document.documentElement.clientHeight) - vv.height > KEYBOARD_MIN
      if (!keyboardOpen || !isTextField(field) || !popup.contains(field)) return apply(0, popup)
      // Eltolás nélkül mérünk (ugyanabban a képkockában, így nem villan), és nincs áttűnés, hogy a mérés ne köztes helyzetet lásson.
      popup.style.translate = ""
      const f = field.getBoundingClientRect()
      const p = popup.getBoundingClientRect()
      apply(keyboardLift(f, p, vv.offsetTop, vv.offsetTop + vv.height), popup)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    // A fókusz váltásakor a billentyűzet még csak nyílik: a visualViewport resize-a hozza a végleges méretet.
    const onFocusOut = () => setTimeout(schedule, 50)

    vv.addEventListener("resize", schedule)
    vv.addEventListener("scroll", schedule)
    viewport.addEventListener("focusin", schedule)
    viewport.addEventListener("focusout", onFocusOut)
    return () => {
      vv.removeEventListener("resize", schedule)
      vv.removeEventListener("scroll", schedule)
      viewport.removeEventListener("focusin", schedule)
      viewport.removeEventListener("focusout", onFocusOut)
      if (frame) cancelAnimationFrame(frame)
      const popup = viewport.querySelector<HTMLElement>('[data-slot="dialog-content"]')
      if (popup) popup.style.translate = ""
    }
  }, [viewport, enabled])
}
