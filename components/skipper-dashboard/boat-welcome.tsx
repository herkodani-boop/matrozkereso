"use client"

import { ShipWheel } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Modals } from "@/components/skipper-dashboard/use-modals"

export function BoatWelcome({
  modals,
}: {
  modals: Modals
}) {
  const { setIsBoatModalOpen } = modals

  return (
    <div className="flex min-h-[60vh] items-center justify-center rounded-3xl border border-border bg-card p-10 text-center shadow-sm">
      <div className="flex flex-col items-center gap-6">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 text-primary">
          <ShipWheel className="h-10 w-10" aria-hidden="true" />
        </span>
        <div className="space-y-3">
          <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground">
            Üdvözlünk a fedélzeten, Kapitány!
          </h1>
          <p className="max-w-xl text-sm leading-7 text-muted-foreground">
            A legénység toborzásához először add meg a hajód alapvető adatait.
          </p>
        </div>
        <Button
          size="lg"
          className="h-14 bg-brand! text-white! hover:bg-brand/90!"
          onClick={() => setIsBoatModalOpen(true)}
        >
          + Új hajó hozzáadása
        </Button>
      </div>
    </div>
  )
}
