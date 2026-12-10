"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { authorizedFetch } from "@/components/crew/crew-data"
import { MAX_REPORT_DETAILS, REPORT_TYPES } from "@/lib/listing-report"

// Szabálytalan hirdetés bejelentése; az admin felületen bírálják el, és az üzemeltető levelet kap róla. Egy hirdetést
// mindenki egyszer jelenthet.
export function ReportDialog({ listing, onClose }: { listing: { id: string; title: string; boatName: string }; onClose: () => void }) {
  const [reason, setReason] = useState("")
  const [details, setDetails] = useState("")
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState<string | null>(null)

  async function send() {
    if (!reason || state === "sending") return
    setState("sending")
    setError(null)
    try {
      const response = await authorizedFetch("/api/listings/report", { method: "POST", body: JSON.stringify({ listingId: listing.id, reason, details }) })
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!response.ok || !result.ok) {
        setError(result.error || "A bejelentést nem sikerült elküldeni. Próbáld újra.")
        return setState("idle")
      }
      setState("sent")
    } catch (sendError) {
      console.error("Hirdetésbejelentési hiba:", sendError)
      setError("A bejelentést nem sikerült elküldeni. Próbáld újra.")
      setState("idle")
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open || state === "sending" ? undefined : onClose())}>
      <DialogContent className="max-w-md gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="gap-1 border-b border-brand-line bg-brand-soft px-6 py-5">
          <DialogTitle className="text-lg font-bold text-brand-ink">Hirdetés bejelentése</DialogTitle>
          <DialogDescription>{listing.boatName} · {listing.title}</DialogDescription>
        </DialogHeader>

        {state === "sent" ? (
          <p role="status" className="px-6 py-5 text-sm">Köszönjük, a bejelentésedet rögzítettük.</p>
        ) : (
          <div className="flex flex-col gap-4 px-6 py-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="report-reason">A bejelentés oka</Label>
              <Select value={reason} onValueChange={(value) => setReason(value ?? "")} itemToStringLabel={(value) => REPORT_TYPES.find((type) => type.value === value)?.label ?? ""}>
                <SelectTrigger id="report-reason" className="w-full data-[size=default]:h-11">
                  <SelectValue placeholder="Válassz egy okot" />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="report-details">További részletek (nem kötelező)</Label>
              <textarea
                id="report-details"
                rows={4}
                maxLength={MAX_REPORT_DETAILS}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                placeholder="Írd le röviden, mi a gond a hirdetéssel."
                className="w-full resize-y rounded-xl border border-input bg-background px-3 py-2 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm"
              />
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          </div>
        )}

        <DialogFooter className="mx-0 mb-0 rounded-b-2xl bg-card px-6 py-4">
          {state === "sent" ? (
            <Button type="button" onClick={onClose} className="h-11 bg-brand! text-white! hover:bg-brand/90!">Bezárás</Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={onClose} disabled={state === "sending"} className="h-11">Mégse</Button>
              <Button type="button" onClick={() => void send()} disabled={!reason || state === "sending"} className="h-11 bg-brand! text-white! hover:bg-brand/90!">
                {state === "sending" ? "Küldés..." : "Bejelentés elküldése"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
