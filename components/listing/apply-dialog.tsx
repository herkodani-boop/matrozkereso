"use client"

import { useState } from "react"
import { DateBlock, primaryButton } from "@/components/crew/crew-ui"
import { readDraft, saveDraft } from "@/components/listing/application"
import { SheetHeader } from "@/components/listing/sheet"
import { Dialog, DialogContent, DialogDescription } from "@/components/ui/dialog"
import { crewRoleLabel } from "@/lib/crew-roles"
import { buildApplicationMessage, MAX_APPLICATION_TEXT } from "@/lib/listing"
import type { PublicListing } from "@/lib/listing-data"

// Jelentkezés egy hirdetésre. Belépés nélkül is kitölthető; a beírt szöveg bezárás és regisztráció után is megmarad.
export function ApplyDialog({
  listing,
  signedIn,
  busy,
  error,
  onSend,
  onClose,
}: {
  listing: PublicListing
  signedIn: boolean
  busy: boolean
  error: string | null
  onSend: (message: string | null) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(() => {
    const saved = readDraft(listing.id)
    return { role: saved && listing.roles.includes(saved.role) ? saved.role : listing.roles[0], text: saved?.text ?? "" }
  })
  const withRoles = listing.roles.length > 1

  function change(next: Partial<typeof draft>) {
    const changed = { ...draft, ...next }
    setDraft(changed)
    saveDraft(listing.id, changed)
  }

  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent sheet showCloseButton={false} className="gap-0 p-0 sm:max-w-md">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy) onSend(buildApplicationMessage(withRoles ? draft.role : null, draft.text))
          }}
          className="flex flex-col gap-5 pb-7 pt-3 sm:pb-5"
        >
          <SheetHeader>Jelentkezés</SheetHeader>

          <div className="flex items-center gap-3.5 px-5">
            <DateBlock startDate={listing.commitment === "szezon" ? null : listing.startDate} endDate={listing.endDate} />
            <div className="min-w-0">
              <p className="break-words text-[17px] font-semibold leading-snug">{listing.title}</p>
              <DialogDescription className="text-[15px]">{[listing.boat.name, listing.location].filter(Boolean).join(" · ")}</DialogDescription>
            </div>
          </div>

          {withRoles ? (
            <fieldset className="px-5">
              <legend className="mb-2.5 text-base font-semibold">Mit vállalnál?</legend>
              <div className="flex flex-col gap-2">
                {listing.roles.map((role) => {
                  const selected = draft.role === role
                  return (
                    <label
                      key={role}
                      className={`flex min-h-[50px] cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-2 text-base font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-ink ${
                        selected ? "border-brand-ink bg-brand-soft ring-1 ring-brand-ink" : "border-border hover:border-brand/40"
                      }`}
                    >
                      <span className="first-letter:uppercase">{crewRoleLabel(role)}</span>
                      <input type="radio" name="apply-role" value={role} checked={selected} onChange={() => change({ role })} className="h-5 w-5 shrink-0 accent-brand-ink outline-none" />
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="flex flex-col gap-2 px-5">
            <label htmlFor="apply-text" className="text-base font-semibold">Pár szó magadról</label>
            <textarea
              id="apply-text"
              rows={4}
              maxLength={MAX_APPLICATION_TEXT}
              value={draft.text}
              onChange={(event) => change({ text: event.target.value })}
              placeholder="Mennyit vitorláztál eddig? Mit csinálnál szívesen?"
              className="w-full resize-none rounded-xl border border-input bg-transparent px-3.5 py-3 text-base leading-normal outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          <div className="flex flex-col gap-3 px-5">
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <button type="submit" disabled={busy} className={`${primaryButton} h-13! text-[17px]! font-bold!`}>
              {busy ? "Küldés..." : "Jelentkezés elküldése"}
            </button>
            {signedIn ? null : (
              <p className="text-center text-sm text-muted-foreground">Ha még nincs fiókod, a következő lépésben létrehozod. Amit most beírsz, addig megőrizzük.</p>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
