"use client"

import { useEffect } from "react"
import type { CaptainTold } from "@/lib/attendance-letters"
import { givenName } from "@/lib/event-format"

export type AnswerNotice = {
  eventId: string
  title: string
  status: "confirmed" | "declined"
  // Ide áll vissza, ha meggondolja magát.
  previous: "confirmed" | "declined" | "open"
  captainName: string | null
  told: CaptainTold
}

// Honnan tudja meg a kapitány. A lemondásról levelet kap, a többi választ az oldalon látja.
export const captainToldText: Record<CaptainTold, string> = {
  urgent: "levelet kap róla.",
  digest: "az esti levélből tudja meg.",
  site: "már látja.",
}

const VISIBLE_MS = 8000

// Visszajelzés a válasz után: mit mentettünk, és egy koppintással visszavonható.
export function AnswerToast({ notice, busy, onUndo, onClose }: { notice: AnswerNotice | null; busy: boolean; onUndo: () => void; onClose: () => void }) {
  useEffect(() => {
    if (!notice || busy) return
    const timer = window.setTimeout(onClose, VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [notice, busy, onClose])

  const captain = givenName(notice?.captainName)
  return (
    // A tároló mindig jelen van, hogy a képernyőolvasó a megjelenő szöveget is felolvassa.
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4">
      {notice ? (
        <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-xl bg-[#0c2536] py-1.5 pl-4 pr-2 text-[15px] text-white shadow-lg">
          <span className="min-w-0 py-1.5">
            {notice.status === "confirmed" ? "Mész" : "Nem mész"}: {notice.title}. {captain || "A kapitány"} {captainToldText[notice.told]}
          </span>
          <button type="button" disabled={busy} onClick={onUndo} className="inline-flex h-11 shrink-0 items-center rounded-lg px-3 font-semibold text-[#a9d4e6] transition-colors hover:bg-white/10 disabled:opacity-60">
            {busy ? "Mentés..." : "Visszavonom"}
          </button>
        </div>
      ) : null}
    </div>
  )
}
