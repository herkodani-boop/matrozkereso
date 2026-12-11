"use client"

import { useCallback, useEffect, useRef } from "react"

// Telefonon az alulról nyíló lapok lefelé húzva is bezárhatók, ahogy a telefonok saját lapjai. A lap követi az ujjat;
// ha elég messzire vagy elég gyorsan húzták, kicsúszik és bezárul, különben visszaugrik a helyére.

// A Tailwind `sm` töréspontja alatt lap az ablak; fölötte középső ablak vagy lenyíló menü, ott nincs mit húzni.
const PHONE_QUERY = "(max-width: 639.98px)"
const SLIDE_MS = 180

type Sample = { y: number; t: number }

// Bezárul, ha a lap magasságának negyedénél (de legfeljebb 120 képpontnál) messzebbre húzták,
// vagy ha egy rövid, gyors mozdulattal lefelé pöccintették (legalább 0,4 képpont/ezredmásodperc).
export function shouldCloseSheet(distance: number, velocity: number, sheetHeight: number) {
  if (distance <= 0) return false
  if (distance >= Math.min(120, sheetHeight / 4)) return true
  return velocity >= 0.4 && distance >= 24
}

// Az első mozdulat dönt: a lefelé húzás a lapot viszi, a felfelé húzás a tartalmat görgeti.
export function isSheetDrag(dx: number, dy: number) {
  return dy > 0 && Math.abs(dx) <= dy * 2
}

// Az elengedés előtti utolsó 100 ezredmásodperc átlagsebessége, képpont/ezredmásodpercben.
export function releaseVelocity(samples: Sample[]) {
  const last = samples[samples.length - 1]
  if (!last) return 0
  const first = samples.find((sample) => last.t - sample.t <= 100) ?? last
  const elapsed = last.t - first.t
  return elapsed > 0 ? (last.y - first.y) / elapsed : 0
}

// Görgethető részen a lap csak akkor mozdul, ha a rész a tetején áll, különben az ujj a tartalmat görgeti.
// A `data-sheet-handle` jelű fejlécnél mindig a lap mozdul.
function startsInScrolledArea(target: EventTarget | null) {
  if (!(target instanceof Element) || target.closest("[data-sheet-handle]")) return false
  for (let node: Element | null = target; node && node !== document.body; node = node.parentElement) {
    if (node.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return true
  }
  return false
}

function attachSwipeToClose(sheet: HTMLElement, close: () => void) {
  let start: { x: number; y: number } | null = null
  let dragging = false
  let closing = false
  let samples: Sample[] = []
  const timers = new Set<number>()

  const later = (callback: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id)
      callback()
    }, ms)
    timers.add(id)
  }
  const slideMs = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SLIDE_MS)
  const moveTo = (transform: string, animated: boolean) => {
    const ms = animated ? slideMs() : 0
    sheet.style.transition = ms ? `transform ${ms}ms ease-out` : "none"
    sheet.style.transform = transform
  }

  function onTouchStart(event: TouchEvent) {
    start = null
    dragging = false
    if (closing || event.touches.length !== 1 || !window.matchMedia(PHONE_QUERY).matches) return
    if (startsInScrolledArea(event.target)) return
    const touch = event.touches[0]
    start = { x: touch.clientX, y: touch.clientY }
    samples = [{ y: touch.clientY, t: event.timeStamp }]
  }

  function onTouchMove(event: TouchEvent) {
    if (!start) return
    const touch = event.touches[0]
    if (event.touches.length !== 1 || !touch) {
      release(false)
      return
    }
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (!dragging) {
      if (dx === 0 && dy === 0) return
      // A böngésző már görget, ha a mozdulat nem állítható meg; akkor a tartalomé marad.
      if (!event.cancelable || !isSheetDrag(dx, dy)) {
        start = null
        return
      }
      dragging = true
    }
    event.preventDefault()
    samples.push({ y: touch.clientY, t: event.timeStamp })
    if (samples.length > 8) samples.shift()
    moveTo(`translateY(${Math.max(0, dy)}px)`, false)
  }

  function release(allowClose: boolean) {
    const origin = start
    const wasDragging = dragging
    start = null
    dragging = false
    if (!origin || !wasDragging) return
    const last = samples[samples.length - 1]
    const distance = last ? last.y - origin.y : 0
    if (!allowClose || !shouldCloseSheet(distance, releaseVelocity(samples), sheet.getBoundingClientRect().height)) {
      moveTo("", true)
      return
    }
    closing = true
    // A párbeszédablakos lap kilépő animációja (tw-animate-css) innen folytatódjon lefelé, ne ugorjon vissza középre.
    sheet.style.setProperty("--tw-exit-translate-y", "100%")
    sheet.style.setProperty("--tw-exit-scale", "1")
    moveTo("translateY(100%)", true)
    later(() => {
      close()
      // Ha a lap mégsem zárult be (például épp küldés folyik), visszajön a helyére.
      later(() => {
        if (!sheet.isConnected || sheet.hasAttribute("data-closed")) return
        closing = false
        sheet.style.removeProperty("--tw-exit-translate-y")
        sheet.style.removeProperty("--tw-exit-scale")
        moveTo("", true)
      }, 400)
    }, slideMs())
  }

  const onTouchEnd = () => release(true)
  const onTouchCancel = () => release(false)

  sheet.addEventListener("touchstart", onTouchStart, { passive: true })
  sheet.addEventListener("touchmove", onTouchMove, { passive: false })
  sheet.addEventListener("touchend", onTouchEnd)
  sheet.addEventListener("touchcancel", onTouchCancel)
  return () => {
    sheet.removeEventListener("touchstart", onTouchStart)
    sheet.removeEventListener("touchmove", onTouchMove)
    sheet.removeEventListener("touchend", onTouchEnd)
    sheet.removeEventListener("touchcancel", onTouchCancel)
    timers.forEach((id) => window.clearTimeout(id))
  }
}

// A lap elemére tett ref. A lapot csak telefonos szélességen lehet húzni; `enabled: false` mellett sehol.
export function useSwipeToClose(onClose: () => void, enabled = true) {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  return useCallback(
    (node: HTMLElement | null) => {
      if (!node || !enabled) return
      return attachSwipeToClose(node, () => onCloseRef.current())
    },
    [enabled]
  )
}
