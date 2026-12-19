"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Skeleton } from "@/components/ui/skeleton"
import { authorizedFetch } from "@/components/crew/crew-data"
import { useNativePlatform } from "@/components/native-app-bridge"
import { canActAutomatically } from "@/lib/automatic-action"
import { enablePush } from "@/lib/push-client"

// push: a telefonos app értesítései; null, ha nem itt állítható (a levél linkjén).
type Preferences = { daily: boolean; urgent: boolean; push: boolean | null; pushDevices: number }
type Switch = "daily" | "urgent" | "push"

const PUSH_OPTION = {
  key: "push" as const,
  title: "Értesítés a telefonra",
  text: "A Matrózkereső appban: új jelentkező, döntés a jelentkezésedről, 3 napon belüli változás, meghívó, és ha egy esemény a válaszodra vár.",
}
const OPTIONS: { key: Switch; title: string; text: string }[] = [
  { key: "daily", title: "Napi összefoglaló", text: "Új és módosult események, ami még a válaszodra vár, és kapitányként a lemondások. Naponta legfeljebb egy levél." },
  { key: "urgent", title: "Sürgős változás", text: "Azonnal írunk, ha egy 3 napon belüli esemény változik vagy elmarad, kapitányként akkor is, ha valaki lemondja." },
]

// token: a levélből nyíló, belépés nélküli változat; nélküle a bejelentkezett felhasználó beállításai.
async function request(token: string | undefined, changes: Partial<Record<Switch, boolean>>): Promise<Preferences> {
  const init = { method: "POST", body: JSON.stringify({ ...changes, token }) }
  const response = token ? await fetch("/api/email-preferences", { ...init, headers: { "Content-Type": "application/json" } }) : await authorizedFetch("/api/email-preferences", init)
  const result = (await response.json().catch(() => ({}))) as Partial<Preferences> & { ok?: boolean; error?: string }
  if (!response.ok || !result.ok) throw new Error(result.error || "A beállításaidat nem sikerült betölteni. Próbáld újra.")
  return {
    daily: result.daily !== false,
    urgent: result.urgent !== false,
    push: typeof result.push === "boolean" ? result.push : null,
    pushDevices: typeof result.pushDevices === "number" ? result.pushDevices : 0,
  }
}

// Milyen leveleket kér a csapatairól. A profil oldalon és a levelek „Beállítás” linkjén ugyanez jelenik meg.
export function MailPreferences({ token }: { token?: string }) {
  const searchParams = useSearchParams()
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const [saving, setSaving] = useState<Switch | null>(null)
  const inApp = useNativePlatform() !== null
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    // A levél „Leiratkozás” linkje (?ki=napi) rögtön ki is kapcsolja.
    const off = token ? searchParams.get("ki") : null
    const key: Switch | null = off === "napi" ? "daily" : off === "surgos" ? "urgent" : null
    const unsubscribe = key !== null && canActAutomatically()
    request(token, unsubscribe ? { [key]: false } : {})
      .then((result) => {
        setPreferences(result)
        if (!unsubscribe) return
        setNotice(key === "daily" ? "Leiratkoztál a napi összefoglalóról. Itt bármikor visszakapcsolhatod." : "Leiratkoztál a sürgős levelekről. Itt bármikor visszakapcsolhatod.")
        window.history.replaceState(null, "", window.location.pathname)
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "A beállításaidat nem sikerült betölteni."))
  }, [token, searchParams])

  // A telefonos kapcsoló az appban, és ott, ahol már van belépett telefon.
  const options = preferences?.push !== null && preferences && (inApp || preferences.pushDevices > 0) ? [PUSH_OPTION, ...OPTIONS] : OPTIONS

  async function toggle(key: Switch) {
    if (!preferences || saving) return
    const previous = preferences
    const next = !preferences[key]
    setSaving(key)
    setError(null)
    setNotice(null)
    setPreferences({ ...preferences, [key]: next })
    try {
      setPreferences(await request(token, { [key]: next }))
      // Bekapcsoláskor a telefon engedélye is kell; ha a telefon beállításaiban tiltva van, szólunk.
      if (key === "push" && next && inApp && !(await enablePush())) {
        setNotice("A telefon nem engedi az értesítéseket. A telefon Beállítások › Értesítések menüjében kapcsold be a Matrózkeresőnek.")
      }
    } catch (saveError) {
      setPreferences(previous)
      setError(saveError instanceof Error ? saveError.message : "A beállításodat nem sikerült elmenteni. Próbáld újra.")
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="status">{notice ? <p className="rounded-xl bg-success-soft px-4 py-3 text-[15px] text-success-ink">{notice}</p> : null}</div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {preferences ? (
        <div className="rounded-2xl border border-border bg-card px-4">
          {options.map((option) => (
            <div key={option.key} className="flex items-start gap-4 border-b border-border/70 py-4 last:border-b-0">
              <div className="min-w-0 flex-1">
                <h3 id={`mail-${option.key}`} className="font-semibold">{option.title}</h3>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{option.text}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences[option.key] === true}
                aria-labelledby={`mail-${option.key}`}
                disabled={saving !== null}
                onClick={() => void toggle(option.key)}
                className="flex h-11 w-[52px] shrink-0 items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-ink focus-visible:ring-offset-2"
              >
                <span className={`flex h-[30px] w-[52px] rounded-full p-[3px] transition-colors ${preferences[option.key] === true ? "justify-end bg-brand" : "justify-start bg-[#8593a1]"}`}>
                  <span className="h-6 w-6 rounded-full bg-white" />
                </span>
              </button>
            </div>
          ))}
        </div>
      ) : error ? null : (
        <Skeleton className="h-44 w-full rounded-2xl" />
      )}
      <p className="text-sm leading-relaxed text-muted-foreground">A meghívókat, a jelentkezéseidről szóló döntéseket és a fiókod leveleit mindig elküldjük, mert ezek nélkül nem működik az oldal.</p>
    </div>
  )
}
