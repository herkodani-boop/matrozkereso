"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { canActAutomatically } from "@/lib/automatic-action"
import { alertSummary, describeAlert } from "@/lib/listing-alert-condition"
import { alertsRequest, announceAlertsChanged, type AlertsState } from "./alerts-api"

// A „Szólunk, ha lesz szabad hely” feliratkozások: a Profilom › Értesítések alatt és a levél „Értesítések beállítása”
// linkjén. A levél „Leiratkozás” linkje (?ki=szabad-hely) mindet törli.
export function AlertSettings({ token }: { token?: string }) {
  const searchParams = useSearchParams()
  const [state, setState] = useState<AlertsState | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const unsubscribe = token !== undefined && searchParams.get("ki") === "szabad-hely" && canActAutomatically()
    alertsRequest({ action: unsubscribe ? "delete-all" : "list" }, token)
      .then((result) => {
        setState(result)
        if (!unsubscribe) return
        setNotice("Leiratkoztál a szabad helyekről szóló levelekről. A Szabad helyek oldalon bármikor újra kérheted.")
        window.history.replaceState(null, "", window.location.pathname)
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Az értesítéseidet nem sikerült betölteni."))
  }, [token, searchParams])

  async function remove(id: string) {
    if (busy) return
    setBusy(id)
    setError(null)
    setNotice(null)
    try {
      setState(await alertsRequest({ action: "delete", id }, token))
      setNotice("Az értesítést leállítottuk.")
      announceAlertsChanged()
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Az értesítést nem sikerült leállítani. Próbáld újra.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="font-semibold">Szabad hely értesítések</h3>
        <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">Hetente legfeljebb egy levél, ha feladnak hozzád illő új szabad helyet.</p>
      </div>
      <div role="status">{notice ? <p className="rounded-xl bg-success-soft px-4 py-3 text-[15px] text-success-ink">{notice}</p> : null}</div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {state === null ? null : state.alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Most nem kérsz ilyen levelet. A{" "}
          <Link href="/bongeszes" className="font-semibold text-brand-ink underline-offset-4 hover:underline">
            Szabad helyek
          </Link>{" "}
          oldalon, ha kevés a találat, kérheted, hogy szóljunk.
        </p>
      ) : (
        <ul className="rounded-2xl border border-border bg-card px-4">
          {state.alerts.map((alert) => {
            const level = describeAlert(alert, state.level)[1]
            return (
              <li key={alert.id} className="flex items-center gap-3 border-b border-border/70 py-3 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="font-medium [overflow-wrap:anywhere]">{alertSummary(alert)}</p>
                  <p className="text-sm text-muted-foreground">Szint: {level.value}</p>
                </div>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void remove(alert.id)}
                  aria-label={`Leállítom: ${alertSummary(alert)}`}
                  className="inline-flex h-11 shrink-0 items-center rounded-xl border border-border px-3.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
                >
                  {busy === alert.id ? "Leállítás…" : "Leállítom"}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
