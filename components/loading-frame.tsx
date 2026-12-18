"use client"

import { useEffect, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

// Az oldal-szintű betöltési vázak kerete. A váz helye az elejétől megvan (a lap nem ugrik), de 300 ms-ig
// láthatatlan, hogy gyors betöltésnél ne villanjon fel (.skeleton-delayed, app/globals.css).
//
// Egymás utáni vázaknál (loading.tsx -> RequireAuth -> oldal -> adat) a késleltetés nem indul újra: az új keret
// attól számolja a maradékot, hogy az első megjelent. Így a már látható váz nem tűnik el 300 ms-ra a cserekor.
const DELAY_MS = 300
// Ennyi ideig számít ugyanannak a betöltésnek, ha az egyik keret már eltűnt, a következő még nem jelent meg.
const GAP_MS = 200

let episodeStart = 0
let activeFrames = 0
let lastFrameEnd = 0

function delayForNewFrame() {
  // A szerver minden kérésnél ugyanazt a modult használja: ott mindig a teljes késleltetés jár.
  if (typeof window === "undefined") return DELAY_MS
  const now = Date.now()
  if (activeFrames === 0 && now - lastFrameEnd > GAP_MS) episodeStart = now
  return Math.max(0, DELAY_MS - (now - episodeStart))
}

export function LoadingFrame({ label = "Betöltés…", className, children }: { label?: string; className?: string; children: ReactNode }) {
  const [delay] = useState(delayForNewFrame)

  useEffect(() => {
    activeFrames++
    return () => {
      activeFrames--
      lastFrameEnd = Date.now()
    }
  }, [])

  return (
    <div aria-busy="true" className={cn(delay > 0 && "skeleton-delayed", className)} style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}
