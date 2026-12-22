"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { supabase } from "@/lib/supabase"

export type BoatBelongings = { members: number; events: number; listings: number; applications: number }

const FAILED = "A hajót most nem sikerült törölni. Ellenőrizd a kapcsolatot, majd próbáld újra."

const normalize = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("hu")

// A kis- és nagybetű, valamint a fölös szóköz nem számít: telefonon a billentyűzet magától is átírja.
export function isBoatNameTyped(typed: string, boatName: string) {
  return normalize(typed) !== "" && normalize(typed) === normalize(boatName)
}

// Mi tűnik el a hajóval. Számok nélkül (töltés közben vagy hibánál) általánosan sorolja fel.
export function describeBelongings(counts: BoatBelongings | null): string[] {
  if (!counts) return ["a csapatod", "a közelgő eseményeid", "az aktív hirdetéseid", "a jelentkezések"]
  return [
    counts.members > 0 ? `a csapatod: ${counts.members} tag` : null,
    counts.events > 0 ? `${counts.events} közelgő esemény` : null,
    counts.listings > 0 ? `${counts.listings} aktív hirdetés` : null,
    counts.applications > 0 ? `${counts.applications} jelentkezés` : null,
  ].filter((line) => line !== null)
}

async function callApi(path: string, init: RequestInit = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error("Lejárt a bejelentkezésed. Lépj be újra, majd próbáld meg ismét.")
  const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` } })
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error ?? FAILED)
  return payload
}

export function DeleteBoatDialog({ boat, onDeleted, onClose }: { boat: { id: string; name: string }; onDeleted: (message: string) => void; onClose: () => void }) {
  const [counts, setCounts] = useState<BoatBelongings | null>(null)
  const [typed, setTyped] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    callApi(`/api/boats/delete?boatId=${boat.id}`)
      .then((payload: BoatBelongings) => { if (active) setCounts(payload) })
      .catch((loadError) => console.error("A hajóhoz tartozó adatok összesítési hibája:", loadError))
    return () => { active = false }
  }, [boat.id])

  const canDelete = isBoatNameTyped(typed, boat.name)
  const lines = describeBelongings(counts)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy || !canDelete) return
    setBusy(true)
    setError(null)
    try {
      await callApi("/api/boats/delete", { method: "POST", body: JSON.stringify({ boatId: boat.id }) })
      onDeleted("A hajódat töröltük. A fiókod megmaradt, bármikor felvehetsz új hajót.")
    } catch (deleteError) {
      console.error("Hajótörlési hiba:", deleteError)
      setError(deleteError instanceof Error && !(deleteError instanceof TypeError) ? deleteError.message : FAILED)
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DialogContent dimParent liftAboveKeyboard className="max-w-sm gap-0 rounded-2xl p-0">
        <form noValidate onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-4 p-6">
          <DialogHeader className="gap-2">
            <DialogTitle className="pr-6 text-lg font-bold tracking-tight text-foreground">Hajó törlése</DialogTitle>
            <DialogDescription className="text-pretty leading-relaxed [overflow-wrap:anywhere]">
              {lines.length > 0 ? `A(z) ${boat.name} törlésével ez is eltűnik:` : `A(z) ${boat.name} eltűnik az oldalról. Nincs hozzá csapat, közelgő esemény, aktív hirdetés vagy jelentkezés.`}
            </DialogDescription>
          </DialogHeader>
          {lines.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-sm font-medium text-foreground">
              {lines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          ) : null}
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
            {lines.length > 0 ? "A közelgő események elmaradnak, a hirdetések lezárulnak. A csapat és a jelentkezők értesítést kapnak róla. " : null}
            A korábbi események sem látszanak többé. A törlést magad nem tudod visszavonni; a fiókod megmarad.
          </p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="delete-boat-name" className="block leading-relaxed [overflow-wrap:anywhere]">
              A törléshez írd be a hajó nevét: <strong className="font-bold">{boat.name}</strong>
            </Label>
            <Input
              id="delete-boat-name"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              disabled={busy}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              className="h-11"
            />
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" className="h-11 flex-1" disabled={busy} onClick={onClose}>Mégse</Button>
            <Button type="submit" className="h-11 flex-1 bg-red-600! text-white! hover:bg-red-600/90!" disabled={busy || !canDelete}>
              {busy ? "Törlés..." : "Hajó törlése"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
