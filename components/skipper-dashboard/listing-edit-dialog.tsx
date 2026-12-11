"use client"

import { useState, type FormEvent, type ReactNode } from "react"
import { CrewCountStepper, MaxApplicantsPicker, RolePicker } from "@/components/listing/form-fields"
import { SheetHeader } from "@/components/listing/sheet"
import { DateBlock } from "@/components/crew/crew-ui"
import { listingWhenAndWhere, saveListing, ListingFormError, type AdRow } from "@/components/skipper-dashboard/listings"
import type { Listing } from "@/components/skipper-dashboard/types"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Dialog, DialogContent, DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { budapestDateKey, capitalizeFirst, weekdayRange } from "@/lib/event-format"
import { checkListingForm, MAX_NOTE_LENGTH, MIN_CREW_NEEDED, type ListingForm, type ListingFormErrors } from "@/lib/listing"

const heading = "text-base font-semibold"

function toForm(listing: Listing): ListingForm {
  return {
    positions: listing.roles,
    crewNeeded: listing.crewNeeded ?? MIN_CREW_NEEDED,
    beginner: listing.level === "kezdo",
    note: listing.note,
    maxApplicants: listing.maxApplicants,
    title: listing.event,
    location: listing.location,
    startDate: listing.startDate ?? "",
    endDate: listing.endDate ?? "",
  }
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}

// Nyitott hirdetés szerkesztése. Az eseményhez tartozónál a név, a nap és a helyszín az eseményé, ott módosítható.
export function ListingEditDialog({
  listing,
  pendingCount,
  hasApplicants,
  onSaved,
  onEditEvent,
  onDelete,
  onClose,
}: {
  listing: Listing
  pendingCount: number
  hasApplicants: boolean
  onSaved: (ad: AdRow, applicants: number) => void
  // Csak ha a hirdetés eseményhez tartozik, és az esemény itt szerkeszthető.
  onEditEvent: (() => void) | null
  onDelete: () => void
  onClose: () => void
}) {
  const [form, setForm] = useState(() => toForm(listing))
  const [errors, setErrors] = useState<ListingFormErrors>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const linked = listing.eventId !== null
  const season = listing.commitment === "szezon"
  const factsChanged = !linked && (form.startDate !== (listing.startDate ?? "") || form.endDate !== (listing.endDate ?? "") || form.location.trim() !== listing.location)

  function change(next: Partial<ListingForm>) {
    setForm((previous) => ({ ...previous, ...next }))
    setErrors((previous) => Object.fromEntries(Object.entries(previous).filter(([field]) => !(field in next))))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const found = checkListingForm(form, { event_id: listing.eventId, commitment: listing.commitment, start_date: listing.startDate, end_date: listing.endDate })
    setErrors(found)
    setSaveError(null)
    if (Object.keys(found).length > 0) return
    setBusy(true)
    try {
      const { ad, applicants } = await saveListing(listing.id, form)
      onSaved(ad, applicants)
    } catch (error) {
      console.error("Hirdetés szerkesztési hiba:", error)
      if (error instanceof ListingFormError) setErrors(error.fields)
      setSaveError(error instanceof Error ? error.message : "A hirdetést most nem sikerült menteni. Próbáld újra.")
      setBusy(false)
    }
  }

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent sheet swipeToClose={false} showCloseButton={false} className="flex max-h-[calc(100dvh-0.75rem)] flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100dvh-3rem)] sm:max-w-lg">
        <form noValidate onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <SheetHeader className="h-16 border-b border-border">Hirdetés szerkesztése</SheetHeader>
          <DialogDescription className="sr-only">{listing.event}</DialogDescription>

          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-5">
            {linked ? (
              <section className="flex flex-col gap-2.5 rounded-2xl bg-secondary px-3.5 pb-1 pt-3.5">
                <div className="flex items-center gap-3.5">
                  <DateBlock startDate={listing.startDate} endDate={listing.endDate} />
                  <div className="min-w-0">
                    <p className="break-words text-[17px] font-semibold leading-snug">{listing.event}</p>
                    <p className="text-sm text-foreground/80">
                      {listing.startDate ? [capitalizeFirst(weekdayRange(listing.startDate, listing.endDate)), listing.location].filter(Boolean).join(" · ") : listingWhenAndWhere(listing)}
                    </p>
                  </div>
                </div>
                <p className={`text-sm leading-normal text-foreground/80 ${onEditEvent ? "" : "pb-2.5"}`}>A név, a nap és a helyszín az eseményből jön. Ha ott módosítod, a hirdetésen is átíródik.</p>
                {onEditEvent ? (
                  <button type="button" onClick={onEditEvent} className="inline-flex h-11 items-center self-start text-[15px] font-semibold text-brand-ink underline underline-offset-4">Esemény szerkesztése</button>
                ) : null}
              </section>
            ) : (
              <section className="flex flex-col gap-3.5">
                <Field id="edit-listing-title" label="Cím" error={errors.title}>
                  <Input id="edit-listing-title" value={form.title} maxLength={120} onChange={(event) => change({ title: event.target.value })} className="h-11" aria-invalid={Boolean(errors.title)} />
                </Field>
                <Field id="edit-listing-location" label="Helyszín" error={errors.location}>
                  <Input id="edit-listing-location" value={form.location} maxLength={120} onChange={(event) => change({ location: event.target.value })} className="h-11" aria-invalid={Boolean(errors.location)} />
                </Field>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Field id="edit-listing-start" label={season ? "Szezon kezdete" : "Kezdete"} error={errors.startDate}>
                    <DatePicker id="edit-listing-start" min={season ? undefined : budapestDateKey()} value={form.startDate} onChange={(startDate) => change({ startDate })} aria-invalid={Boolean(errors.startDate)} />
                  </Field>
                  <Field id="edit-listing-end" label={season ? "Szezon vége" : "Vége (több napnál)"} error={errors.endDate}>
                    <DatePicker id="edit-listing-end" min={form.startDate || undefined} initialMonth={form.startDate || undefined} value={form.endDate} onChange={(endDate) => change({ endDate })} aria-invalid={Boolean(errors.endDate)} />
                  </Field>
                </div>
                {!season && form.endDate ? (
                  <button type="button" onClick={() => change({ endDate: "" })} className="-my-1.5 inline-flex h-11 items-center self-start text-sm font-semibold text-brand-ink underline underline-offset-4">Egynapos, nem kell végdátum</button>
                ) : null}
              </section>
            )}

            <section className="flex flex-col gap-3">
              <h3 className={heading}>Kit keresel?</h3>
              <RolePicker value={form.positions} invalid={Boolean(errors.positions)} onChange={(positions) => change({ positions })} />
              {errors.positions ? <p role="alert" className="text-sm text-destructive">{errors.positions}</p> : null}
              <div className="divide-y divide-border/70 rounded-2xl border border-border px-3.5">
                <div className="flex min-h-[60px] items-center justify-between gap-3">
                  <span id="edit-listing-crew" className="text-base font-medium">Hány főt keresel?</span>
                  <CrewCountStepper value={form.crewNeeded} onChange={(crewNeeded) => change({ crewNeeded })} labelledBy="edit-listing-crew" />
                </div>
                <label className="flex min-h-[52px] cursor-pointer items-center gap-3 text-base">
                  <input type="checkbox" checked={form.beginner} onChange={(event) => change({ beginner: event.target.checked })} className="h-5 w-5 accent-brand-ink" />
                  Kezdőket is szívesen látok
                </label>
              </div>
            </section>

            <div className="flex flex-col gap-2">
              <label htmlFor="edit-listing-note" className={heading}>Üzenet a jelentkezőknek</label>
              <textarea
                id="edit-listing-note"
                rows={3}
                maxLength={MAX_NOTE_LENGTH}
                value={form.note}
                onChange={(event) => change({ note: event.target.value })}
                placeholder="Pl. összeszokott csapat vagyunk, indulás péntek este."
                className="w-full resize-y rounded-xl border border-input bg-transparent px-3.5 py-3 text-base leading-normal outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <span id="edit-listing-limit" className={heading}>Legfeljebb ennyi jelentkezőt fogadsz</span>
              <MaxApplicantsPicker value={form.maxApplicants} onChange={(maxApplicants) => change({ maxApplicants })} labelledBy="edit-listing-limit" />
            </div>

            {hasApplicants ? (
              <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-[15px] leading-normal text-foreground/90">
                {pendingCount > 0 ? `${pendingCount === 1 ? "Egy" : pendingCount} jelentkeződ döntésre vár. ` : ""}
                {factsChanged ? "Mivel változik a nap vagy a helyszín, a jelentkezők mentés után levelet kapnak." : "A jelentkezőknek csak akkor írunk, ha a nap vagy a helyszín változik."}
              </p>
            ) : null}

            <button type="button" disabled={busy} onClick={onDelete} className="-mt-2 inline-flex h-11 items-center self-start text-[15px] font-semibold text-destructive underline-offset-4 hover:underline disabled:opacity-60">Hirdetés törlése</button>
          </div>

          <div className="shrink-0 border-t border-border px-5 pb-5 pt-3 sm:pb-3.5">
            {saveError ? <p role="alert" className="mb-2.5 text-sm text-destructive">{saveError}</p> : null}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2.5">
              <Button type="button" variant="outline" disabled={busy} onClick={onClose} className="h-13 text-base font-semibold text-brand-ink">Mégse</Button>
              <Button type="submit" disabled={busy} className="h-13 bg-brand! text-[17px] font-bold text-white! hover:bg-brand/90!">{busy ? "Mentés..." : "Mentés"}</Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
