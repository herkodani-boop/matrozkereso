"use client"

import { useEffect } from "react"

// iPhone-on a felugró ablak mögötti oldal akkor is mozog, ha a Base UI a body-ra overflow: hidden-t tesz (az iOS ezt nem
// veszi figyelembe), és a billentyűzet alatt ez különösen zavaró: az ujj az oldalt tolja, nem az ablakot. Ezért az ablak
// tartóján minden függőleges érintéses mozdulatot megállítunk, amelyet nem egy tényleg görgethető elem fogad (a tartó
// maga, egy belső lista, egy szövegmező), és amelyiknek az iránya felé van még hova görgetni.

// dy > 0: az ujj lefelé megy, a tartalom a teteje felé görgetne; dy < 0: a vége felé.
export function canScrollVertically(node: Element, dy: number) {
  if (!/auto|scroll/.test(getComputedStyle(node).overflowY)) return false
  if (node.scrollHeight <= node.clientHeight + 1) return false
  return dy > 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1
}

// dx > 0: az ujj jobbra megy, a tartalom a bal széle felé görgetne; dx < 0: a jobb széle felé.
export function canScrollHorizontally(node: Element, dx: number) {
  if (!/auto|scroll/.test(getComputedStyle(node).overflowX)) return false
  if (node.scrollWidth <= node.clientWidth + 1) return false
  return dx > 0 ? node.scrollLeft > 0 : node.scrollLeft + node.clientWidth < node.scrollWidth - 1
}

// A céltól a tartóig (azt is beleértve) van-e olyan elem, amelyik a mozdulat irányában görgetne.
export function hasScrollableAncestor(target: EventTarget | null, root: Element, dy: number, horizontal = false) {
  for (let node = target instanceof Element ? target : null; node; node = node.parentElement) {
    if (horizontal ? canScrollHorizontally(node, dy) : canScrollVertically(node, dy)) return true
    if (node === root) break
  }
  return false
}

// IDEIGLENES mérés a teszt-appban (components/dialog-debug.tsx): hány mozdulatot állított meg az őr.
export const guardStats = { total: 0, blocked: 0, last: "-", off: false }

export function useTouchScrollGuard(root: HTMLElement | null) {
  useEffect(() => {
    if (!root) return
    const el = root
    let lastX = 0
    let lastY = 0
    function onTouchStart(event: TouchEvent) {
      const touch = event.touches[0]
      if (touch) {
        lastX = touch.clientX
        lastY = touch.clientY
      }
    }
    function onTouchMove(event: TouchEvent) {
      const touch = event.touches[0]
      if (guardStats.off) return
      // Összecsippentés (több ujj), már lefoglalt vagy megállíthatatlan mozdulat: nem nyúlunk hozzá.
      if (!touch || event.touches.length !== 1 || event.defaultPrevented || !event.cancelable) return
      const dx = touch.clientX - lastX
      const dy = touch.clientY - lastY
      lastX = touch.clientX
      lastY = touch.clientY
      if (dx === 0 && dy === 0) return
      // Csúszka (input[type=range]) mozdulatát a vezérlő maga kezeli.
      if (event.target instanceof Element && event.target.closest("input[type=range], [role=slider]")) return
      // Vízszintes mozdulat: csak a tényleg oldalra görgethető sor (például a szűrőgombok sora) engedett; az iOS különben
      // oldalra „gumiztatja” a belső görgetőt. A véletlenül oldalra is görgethető dobozokat a globals.css vágja le.
      const horizontal = Math.abs(dx) > Math.abs(dy)
      const block = !hasScrollableAncestor(event.target, el, horizontal ? dx : dy, horizontal)
      guardStats.total += 1
      if (block) guardStats.blocked += 1
      guardStats.last = `${horizontal ? "x" : "y"} ${Math.round(horizontal ? dx : dy)} ${block ? "BLOKK" : "enged"} ${event.target instanceof Element ? event.target.tagName : "?"}`
      if (block) event.preventDefault()
    }
    el.addEventListener("touchstart", onTouchStart, { passive: true })
    el.addEventListener("touchmove", onTouchMove, { passive: false })
    return () => {
      el.removeEventListener("touchstart", onTouchStart)
      el.removeEventListener("touchmove", onTouchMove)
    }
  }, [root])
}
