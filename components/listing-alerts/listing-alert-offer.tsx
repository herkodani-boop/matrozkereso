"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { BellRing, Check } from "lucide-react"
import { AuthGateModal } from "@/components/auth-gate-modal"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription } from "@/components/ui/dialog"
import { SheetHeader } from "@/components/listing/sheet"
import { alertFromFilters, describeAlert, sameAlert, type AlertCondition } from "@/lib/listing-alert-condition"
import type { Level } from "@/lib/profile-completion"
import { ALERTS_CHANGED, alertsRequest, announceAlertsChanged, type AlertsState } from "./alerts-api"
import { rememberAlertIntent } from "./pending-alert"

// „Szólj, ha lesz ilyen hely”: üres és kevés találatnál a Szabad helyeken. A feltétel a szűrőkből (posztok, mire
// szól) és a profil szintjéből jön; a panel felsorolja, és legfeljebb heti egy levelet ígér. Vendégnél a gomb a
// regisztrációt nyitja, és a feliratkozás a belépés után magától létrejön (pending-alert.tsx).
export function ListingAlertOffer({
  filters,
  userId,
  level,
  centered = false,
}: {
  filters: { posts: string[]; commitment: string; search: string }
  userId: string | null
  // A belépett látogató profiljában megadott szint; vendégnél undefined.
  level: Level | null | undefined
  centered?: boolean
}) {
  const condition = alertFromFilters(filters)
  // A betöltött feliratkozások annak a fióknak, akié; kilépés után nem számítanak.
  const [loaded, setLoaded] = useState<{ userId: string; value: AlertsState } | null>(null)
  const state = userId && loaded?.userId === userId ? loaded.value : null
  const [open, setOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    let active = true
    const load = () =>
      alertsRequest({ action: "list" })
        .then((result) => {
          if (active) setLoaded({ userId, value: result })
        })
        .catch((loadError: unknown) => console.error("A szabad hely értesítések nem töltődtek be:", loadError))
    void load()
    window.addEventListener(ALERTS_CHANGED, load)
    return () => {
      active = false
      window.removeEventListener(ALERTS_CHANGED, load)
    }
  }, [userId])

  const subscribed = state?.alerts.some((alert) => sameAlert(alert, condition)) ?? false
  const lines = describeAlert(condition, userId ? (state?.level ?? level ?? null) : undefined)

  async function subscribe() {
    if (!userId) {
      // Belépés vagy regisztráció után magától létrejön.
      rememberAlertIntent(condition)
      setOpen(false)
      setAuthOpen(true)
      return
    }
    setBusy(true)
    setError(null)
    try {
      setLoaded({ userId, value: await alertsRequest({ action: "create", ...condition }) })
      setOpen(false)
      announceAlertsChanged()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Az értesítést most nem sikerült bekapcsolni. Próbáld újra.")
    } finally {
      setBusy(false)
    }
  }

  if (subscribed) {
    return (
      <p role="status" className={`flex items-start gap-2 text-sm text-success-ink ${centered ? "justify-center text-center" : ""}`}>
        <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          Szólunk, ha lesz ilyen hely.{" "}
          <Link href="/profil#levelek" className="font-semibold underline-offset-4 hover:underline">
            Beállítás
          </Link>
        </span>
      </p>
    )
  }

  return (
    <>
      <Button
        type="button"
        className={`h-11 gap-2 bg-brand font-semibold text-white hover:bg-brand/90 ${centered ? "w-full" : "self-start"}`}
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
      >
        <BellRing className="size-4.5" aria-hidden="true" />
        Szólj, ha lesz ilyen hely
      </Button>

      <Dialog open={open} onOpenChange={(next) => (busy ? undefined : setOpen(next))}>
        <DialogContent sheet showCloseButton={false} aria-modal="true" className="gap-0 p-0 sm:max-w-md">
          <div className="flex flex-col gap-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            <SheetHeader>Levelet küldünk, ha lesz</SheetHeader>
            <DialogDescription className="sr-only">Értesítés új szabad helyről, a szűrőid és a szinted szerint.</DialogDescription>
            <dl className="mx-5 flex flex-col gap-1 rounded-2xl bg-secondary px-4 py-3 text-[15px]">
              {lines.map((line) => (
                <div key={line.label}>
                  <dt className="inline font-semibold">{line.label}:</dt> <dd className="inline">{line.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mx-5 flex min-h-11 items-center gap-3 text-[15px]">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand text-white" aria-hidden="true">
                <Check className="size-4" />
              </span>
              Legfeljebb heti egy összefoglaló
            </p>
            <p className="mx-5 text-[13px] leading-relaxed text-muted-foreground">
              {filters.search.trim() ? "A keresőszót nem figyeljük, csak a posztot és azt, hogy mire szól. " : ""}
              {userId ? "Bármikor leállíthatod a levélből vagy a Profilom › Levelek alatt." : "Ehhez fiók kell: belépés vagy regisztráció után magától bekapcsoljuk. Bármikor leállíthatod."}
            </p>
            {error ? <p role="alert" className="mx-5 text-sm text-destructive">{error}</p> : null}
            <div className="px-5">
              <Button type="button" disabled={busy} onClick={() => void subscribe()} className="h-12 w-full bg-brand text-[15px] font-bold text-white hover:bg-brand/90">
                {busy ? "Bekapcsolás…" : userId ? "Kérem az értesítést" : "Kérem, regisztrálok"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {authOpen ? (
        <AuthGateModal
          open
          onOpenChange={setAuthOpen}
          initialView="register"
          listingAlert={condition}
          returnTo={typeof window === "undefined" ? "/bongeszes" : `${window.location.pathname}${window.location.search}`}
        />
      ) : null}
    </>
  )
}

export type { AlertCondition }
