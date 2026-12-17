"use client"

import { X } from "lucide-react"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"

export function ActionToast({
  feedback,
}: {
  feedback: ActionFeedback
}) {
  const { actionNotice, setActionNotice, actionError, setActionError } = feedback

  if (!actionNotice && !actionError) return null

  return (
    // Nyitott ablaknál a sikeres művelet üzenete telefonon az ablak gombjait takarná, ezért olyankor nem látszik.
    <div className={`pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] ${actionError ? "" : "[body:has([data-slot=dialog-content])_&]:hidden"}`}>
      <div
        role={actionError ? "alert" : "status"}
        aria-live={actionError ? "assertive" : "polite"}
        aria-atomic="true"
        className={`pointer-events-auto flex w-full max-w-lg items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
          actionError
            ? "border-destructive/30 bg-card text-destructive"
            : "border-brand/30 bg-card text-foreground"
        }`}
      >
        <span>{actionError ?? actionNotice}</span>
        <button
          type="button"
          aria-label="Értesítés bezárása"
          onClick={() => {
            setActionNotice(null)
            setActionError(null)
          }}
          className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
