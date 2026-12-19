"use client"

import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Check } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { AuthGateModal } from "@/components/auth-gate-modal"
import { authorizedFetch, notifyCrewDataChanged } from "@/components/crew/crew-data"
import { DateBlock, primaryButton, secondaryButton } from "@/components/crew/crew-ui"
import { capitalizeFirst, weekdayRange } from "@/lib/event-format"
import type { JoinInvite, JoinStatus } from "@/lib/team-join"
import { askForPush } from "@/lib/push-client"
import { BoatPlaceholder } from "@/components/boat-placeholder"

// Aki belépés nélkül nyomta meg a Csatlakozom gombot, annak a belépés vagy a regisztráció után már nem kell még
// egyszer. Ezt a böngésző jegyzi meg, nem a link: egy idegen linkje így nem küldhet kérést a nevében.
const INTENT_MS = 24 * 3_600_000
const intentKey = (code: string) => `csatlakozas:${code}`

function rememberIntent(code: string) {
  try {
    window.localStorage.setItem(intentKey(code), String(Date.now()))
  } catch {
    // Privát ablakban nem tárolható; ilyenkor a belépés után újra meg kell nyomni a gombot.
  }
}

function takeIntent(code: string) {
  try {
    const saved = Number(window.localStorage.getItem(intentKey(code)))
    window.localStorage.removeItem(intentKey(code))
    return saved > 0 && Date.now() - saved < INTENT_MS
  } catch {
    return false
  }
}

export function JoinTeam({ code, invite }: { code: string; invite: JoinInvite }) {
  const { status: authStatus, user } = useAuth()
  const userId = user?.id ?? null
  const [state, setState] = useState<{ userId: string; status: JoinStatus; hasAvatar: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [authView, setAuthView] = useState<"login" | "register" | null>(null)
  const { boat, captainName, crewCount, events } = invite
  const current = state && state.userId === userId ? state : null

  const call = useCallback(async (request: boolean) => {
    const response = await authorizedFetch("/api/boat-team/join", { method: "POST", body: JSON.stringify({ code, request }) })
    const result = (await response.json().catch(() => ({}))) as { ok?: boolean; status?: JoinStatus; hasAvatar?: boolean; error?: string }
    if (!response.ok || !result.ok || !result.status) throw new Error(result.error || "A csatlakozás most nem sikerült. Próbáld újra.")
    if (request) notifyCrewDataChanged()
    // Csatlakozás vagy kérés után kérjük a push-engedélyt a telefonos appban (egyszer).
    if (request && (result.status === "member" || result.status === "pending")) void askForPush()
    return { status: result.status, hasAvatar: result.hasAvatar !== false }
  }, [code])

  useEffect(() => {
    if (!userId) return
    let active = true
    call(takeIntent(code))
      .then((result) => {
        if (active) setState({ userId, ...result })
      })
      .catch((loadError: unknown) => {
        console.error("Meghívó állapotának lekérdezési hiba:", loadError)
        if (!active) return
        setState({ userId, status: "none", hasAvatar: true })
        setError(loadError instanceof Error ? loadError.message : "A csatlakozás most nem sikerült. Próbáld újra.")
      })
    return () => {
      active = false
    }
  }, [userId, code, call])

  async function join() {
    if (!userId) {
      rememberIntent(code)
      setAuthView("register")
      return
    }
    setBusy(true)
    setError(null)
    try {
      setState({ userId, ...(await call(true)) })
    } catch (joinError) {
      console.error("Csatlakozási hiba:", joinError)
      setError(joinError instanceof Error ? joinError.message : "A csatlakozás most nem sikerült. Próbáld újra.")
    } finally {
      setBusy(false)
    }
  }

  if (current?.status === "pending") return <RequestSent boat={boat} hasAvatar={current.hasAvatar} />

  const loading = authStatus === "loading" || (userId !== null && !current)
  const teamHref = `/csapataim?hajo=${encodeURIComponent(boat.id)}`

  return (
    <article className="flex flex-1 flex-col overflow-hidden bg-card sm:flex-none sm:rounded-2xl sm:border sm:border-border">
      <div className="relative h-44 w-full shrink-0 bg-brand-soft">
        {boat.imageUrl ? <Image src={boat.imageUrl} alt={`A(z) ${boat.name} hajó`} fill priority sizes="(max-width: 640px) 100vw, 448px" className="object-cover" /> : <BoatPlaceholder />}
      </div>
      <div className="flex flex-1 flex-col gap-5 p-5">
        <div>
          <p className="text-sm font-semibold text-brand-ink">Meghívó a csapatba</p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{boat.name}</h1>
          <p className="mt-0.5 text-muted-foreground">{[boat.type, boat.harbor].filter(Boolean).join(" · ")}</p>
        </div>

        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-white">{captainName.charAt(0)}</span>
          <div className="text-[15px]">
            <p className="font-semibold">{captainName === "A kapitány" ? captainName : `${captainName} a kapitány`}</p>
            <p className="text-sm text-muted-foreground">{crewCount > 1 ? `${crewCount} fős csapat` : "Most áll össze a csapat"}</p>
          </div>
        </div>

        {events.length > 0 ? (
          <section aria-labelledby="join-events" className="flex flex-col gap-2.5">
            <h2 id="join-events" className="text-sm font-semibold text-muted-foreground">A következő alkalmak</h2>
            <ul className="flex flex-col gap-2.5">
              {events.map((event) => (
                <li key={event.id} className="flex items-center gap-3">
                  <DateBlock startDate={event.startDate} endDate={event.endDate} />
                  <div className="min-w-0">
                    <p className="font-semibold">{event.title}</p>
                    <p className="text-sm text-muted-foreground">{[capitalizeFirst(weekdayRange(event.startDate, event.endDate)), event.location].filter(Boolean).join(" · ")}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

        <div className="mt-auto flex flex-col gap-4">
          {current?.status === "member" ? (
            <>
              <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-[15px] font-medium text-success-ink">Már a csapat tagja vagy.</p>
              <Link href={teamHref} className={`${primaryButton} h-12 text-base`}>Megnyitom a csapatot</Link>
            </>
          ) : current?.status === "captain" ? (
            <>
              <p className="rounded-xl bg-brand-soft px-4 py-3 text-[15px] text-brand-ink">Ez a te csapatod meghívója. A meghívottak ezt az oldalt látják, a kéréseiket a Hajóm oldalon hagyod jóvá.</p>
              <Link href="/kapitany-dashboard?ful=csapat" className={`${primaryButton} h-12 text-base`}>Vissza a csapatomhoz</Link>
            </>
          ) : current?.status === "rejected" ? (
            <p className="rounded-xl bg-secondary px-4 py-3 text-[15px]">A kapitány most nem vett fel a csapatba. Ha szerinted ez tévedés, szólj neki: e-mailben is meghívhat.</p>
          ) : (
            <>
              <p className="rounded-xl bg-secondary px-4 py-3 text-sm leading-relaxed text-foreground/85">
                Ha {captainName === "A kapitány" ? "a kapitány" : captainName} felvesz, a csapattal látjátok egymás nevét, telefonszámát és e-mail-címét.
              </p>
              <div className="flex flex-col gap-1">
                <button type="button" disabled={busy || loading} onClick={() => void join()} className={`${primaryButton} h-12 text-base`}>
                  {busy ? "Küldés..." : "Csatlakozom"}
                </button>
                {!userId && !loading ? (
                  <button
                    type="button"
                    onClick={() => setAuthView("login")}
                    className="inline-flex h-11 items-center justify-center rounded-lg text-[15px] font-semibold text-brand-ink transition-colors hover:bg-secondary"
                  >
                    Már van fiókom, belépek
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>

      {authView ? (
        <AuthGateModal open onOpenChange={(open) => (open ? undefined : setAuthView(null))} initialView={authView} teamInvite returnTo={`/csatlakozas/${code}`} />
      ) : null}
    </article>
  )
}

function RequestSent({ boat, hasAvatar }: { boat: JoinInvite["boat"]; hasAvatar: boolean }) {
  return (
    <div className="flex flex-1 flex-col gap-6 px-5 py-10">
      <div role="status" className="flex flex-col items-center gap-3.5 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success-ink">
          <Check className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Elküldtük a kapitánynak</h1>
        <p className="max-w-[310px] text-muted-foreground">Amint jóváhagyja a felvételedet, levelet kapsz, és a kezdőlapodon is megjelennek a csapat eseményei.</p>
      </div>

      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-3.5">
        <span className="relative h-14 w-[72px] shrink-0 overflow-hidden rounded-lg bg-brand-soft">
          {boat.imageUrl ? <Image src={boat.imageUrl} alt="" fill sizes="72px" className="object-cover" /> : <BoatPlaceholder />}
        </span>
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <p className="max-w-full truncate font-semibold">{boat.name}</p>
          <span className="rounded-full bg-brand-orange/15 px-2.5 py-0.5 text-[13px] font-semibold text-attention-ink">Jóváhagyásra vár</span>
        </div>
      </div>

      {hasAvatar ? null : (
        <div className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-[18px]">
          <div>
            <h2 className="font-semibold">Addig tölts fel egy képet magadról</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">A csapat így a parton is megismer.</p>
          </div>
          <Link href="/profil" className={`${secondaryButton} h-12 text-brand-ink`}>Profilkép feltöltése</Link>
        </div>
      )}
      <Link href="/" className="inline-flex h-11 items-center justify-center self-center px-4 text-[15px] font-semibold text-brand-ink underline-offset-4 hover:underline">Kezdőlap</Link>
    </div>
  )
}
