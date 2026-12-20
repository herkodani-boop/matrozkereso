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

// A céltól a tartóig (azt is beleértve) van-e olyan elem, amelyik a mozdulat irányában görgetne.
export function hasScrollableAncestor(target: EventTarget | null, root: Element, dy: number) {
  for (let node = target instanceof Element ? target : null; node; node = node.parentElement) {
    if (canScrollVertically(node, dy)) return true
    if (node === root) break
  }
  return false
}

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
      // Összecsippentés (több ujj), már lefoglalt vagy megállíthatatlan mozdulat: nem nyúlunk hozzá.
      if (!touch || event.touches.length !== 1 || event.defaultPrevented || !event.cancelable) return
      const dx = touch.clientX - lastX
      const dy = touch.clientY - lastY
      lastX = touch.clientX
      lastY = touch.clientY
      // Vízszintes mozdulat (csúsztatható sor, csúszka): azt a böngésző intézi.
      if (dy === 0 || Math.abs(dx) > Math.abs(dy)) return
      if (!hasScrollableAncestor(event.target, el, dy)) event.preventDefault()
    }
    el.addEventListener("touchstart", onTouchStart, { passive: true })
    el.addEventListener("touchmove", onTouchMove, { passive: false })
    return () => {
      el.removeEventListener("touchstart", onTouchStart)
      el.removeEventListener("touchmove", onTouchMove)
    }
  }, [root])
}
