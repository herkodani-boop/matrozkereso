"use client"

import { useId, useState } from "react"
import { Flag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { authorizedFetch } from "@/components/crew/crew-data"
import { forgetBrowseResults } from "@/components/listing/browse-memory"
import { MAX_USER_REPORT_DETAILS, USER_REPORT_REASONS, type UserReportContext } from "@/lib/user-report"

// Felhasználó bejelentése és letiltása egy ablakban. A bejelentést az admin bírálja el; a letiltás kölcsönös
// (egymás hirdetéseit nem látják, és nem jelentkezhetnek rájuk). Egyikről sem kap értesítést a másik fél.

export type SafetyTarget = { userId: string; name: string; context: UserReportContext; listingId?: string | null }

type Outcome = { reported: boolean; blocked: boolean }

export function UserSafetyDialog({ target, onClose, onBlocked }: { target: SafetyTarget; onClose: () => void; onBlocked?: () => void }) {
  const ids = useId()
  const [reason, setReason] = useState("")
  const [details, setDetails] = useState("")
  const [alsoBlock, setAlsoBlock] = useState(false)
  const [busy, setBusy] = useState<null | "report" | "block">(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function post(url: string, body: Record<string, unknown>) {
    const response = await authorizedFetch(url, { method: "POST", body: JSON.stringify(body) })
    const result = (await response.json().catch(() => ({}))) as { ok?: boolean; blocked?: boolean; error?: string }
    if (!response.ok || !result.ok) throw new Error(result.error || "Most nem sikerült. Próbáld újra.")
    return result
  }

  function finish(next: Outcome) {
    if (next.blocked) {
      forgetBrowseResults()
      onBlocked?.()
    }
    setOutcome(next)
  }

  async function report() {
    if (!reason || busy) return
    setBusy("report")
    setError(null)
    try {
      const result = await post("/api/users/report", { userId: target.userId, reason, details, context: target.context, listingId: target.listingId ?? null, block: alsoBlock })
      finish({ reported: true, blocked: result.blocked === true })
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "A bejelentést nem sikerült elküldeni. Próbáld újra.")
    } finally {
      setBusy(null)
    }
  }

  async function block() {
    if (busy) return
    setBusy("block")
    setError(null)
    try {
      await post("/api/users/block", { action: "block", userId: target.userId })
      finish({ reported: false, blocked: true })
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "A letiltás nem sikerült. Próbáld újra.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent className="max-w-md gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="gap-1 border-b border-brand-line bg-brand-soft px-6 py-5">
          <DialogTitle className="text-lg font-bold text-brand-ink">Bejelentés vagy letiltás</DialogTitle>
          <DialogDescription className="break-words">{target.name}</DialogDescription>
        </DialogHeader>

        {outcome ? (
          <div role="status" className="flex flex-col gap-2 px-6 py-5 text-sm leading-relaxed">
            {outcome.reported ? <p>Köszönjük, a bejelentésedet rögzítettük. Mi bíráljuk el.</p> : null}
            {outcome.blocked ? (
              <p>
                {outcome.reported ? "Le is tiltottad." : `Letiltottad: ${target.name}.`} Egymás hirdetéseit nem látjátok, és nem jelentkezhettek
                egymás hirdetésére. A Profilomban, a Letiltott felhasználók között oldhatod fel.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-4 px-6 py-5">
            <p className="text-sm leading-relaxed text-muted-foreground">
              A bejelentést mi bíráljuk el. Ha letiltod, egymás hirdetéseit nem látjátok, és nem jelentkezhettek egymás hirdetésére.
              Egyikről sem kap értesítést.
            </p>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${ids}-reason`}>A bejelentés oka</Label>
              <Select value={reason} onValueChange={(value) => setReason(value ?? "")} itemToStringLabel={(value) => USER_REPORT_REASONS.find((item) => item.value === value)?.label ?? ""}>
                <SelectTrigger id={`${ids}-reason`} className="w-full data-[size=default]:h-11">
                  <SelectValue placeholder="Válassz egy okot" />
                </SelectTrigger>
                <SelectContent>
                  {USER_REPORT_REASONS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${ids}-details`}>Mi történt? (nem kötelező)</Label>
              <textarea
                id={`${ids}-details`}
                rows={3}
                maxLength={MAX_USER_REPORT_DETAILS}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                placeholder="Írd le röviden, mi a gond."
                className="w-full resize-y rounded-xl border border-input bg-background px-3 py-2 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm"
              />
            </div>
            <label htmlFor={`${ids}-block`} className="flex cursor-pointer items-start gap-2 text-sm">
              <input id={`${ids}-block`} type="checkbox" checked={alsoBlock} onChange={(event) => setAlsoBlock(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-accent" />
              Le is tiltom
            </label>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          </div>
        )}

        <DialogFooter className="mx-0 mb-0 rounded-b-2xl bg-card px-6 py-4">
          {outcome ? (
            <Button type="button" onClick={onClose} className="h-11 bg-brand! text-white! hover:bg-brand/90!">Bezárás</Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={() => void block()} disabled={busy !== null} className="h-11">
                {busy === "block" ? "Letiltás..." : "Csak letiltom"}
              </Button>
              <Button type="button" onClick={() => void report()} disabled={!reason || busy !== null} className="h-11 bg-brand! text-white! hover:bg-brand/90!">
                {busy === "report" ? "Küldés..." : "Bejelentés elküldése"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Kis szöveges gomb, amely az ablakot nyitja. A hívó helyén maradó állapot nélkül használható.
export function UserSafetyButton({ target, onBlocked, label = "Bejelentés", className = "" }: { target: SafetyTarget; onBlocked?: () => void; label?: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Bejelentés vagy letiltás: ${target.name}`}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground ${className}`}
      >
        <Flag className="size-4" aria-hidden="true" />
        {label}
      </button>
      {open ? <UserSafetyDialog target={target} onClose={() => setOpen(false)} onBlocked={onBlocked} /> : null}
    </>
  )
}
