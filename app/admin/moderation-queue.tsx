"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, ExternalLink, LoaderCircle, RotateCcw, ShieldAlert, Trash2 } from "lucide-react"
import { categoryLabel, type ModerationFlagView } from "@/lib/moderation-types"

// Az admin oldal Moderálás része: amit Claude gyanúsnak talált a nyilvános szövegekben és a feltöltött képekben. A
// hirdetést addig elrejtettük, a durva képet töröltük; a végső döntés itt születik.

const timeFormat = new Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" })
const ACTION_LABELS: Record<ModerationFlagView["action"], string | null> = { held: "Elrejtve, amíg döntesz", image_removed: "A képet töröltük", none: null }

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; flags: ModerationFlagView[]; aiReady: boolean }

export function ModerationQueue() {
  const [state, setState] = useState<LoadState>({ status: "loading" })
  const [filter, setFilter] = useState<"open" | "done">("open")

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/moderation", { cache: "no-store" })
      const result = (await response.json().catch(() => ({}))) as { flags?: ModerationFlagView[]; aiReady?: boolean; error?: string }
      if (!response.ok || !result.flags) throw new Error(result.error || "A jelzéseket most nem sikerült betölteni.")
      setState({ status: "ready", flags: result.flags, aiReady: Boolean(result.aiReady) })
    } catch (error) {
      setState((previous) => (previous.status === "ready" ? previous : { status: "error", message: error instanceof Error ? error.message : "A jelzéseket most nem sikerült betölteni." }))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (state.status === "loading") {
    return (
      <div role="status" className="flex items-center gap-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Jelzések betöltése…
      </div>
    )
  }
  if (state.status === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-card p-6 text-sm text-destructive">
        {state.message}
        <button type="button" onClick={() => void load()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 font-medium text-foreground hover:bg-muted">
          <RotateCcw className="size-4" aria-hidden="true" />
          Újra
        </button>
      </div>
    )
  }

  const open = state.flags.filter((flag) => flag.status === "open")
  const done = state.flags.filter((flag) => flag.status !== "open")
  const shown = filter === "open" ? open : done
  const replace = (updated: ModerationFlagView) =>
    setState((previous) => (previous.status === "ready" ? { ...previous, flags: previous.flags.map((flag) => (flag.id === updated.id ? updated : flag)) } : previous))

  return (
    <div className="flex flex-col gap-4">
      {!state.aiReady ? (
        <p className="rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-muted-foreground">
          Claude még nincs bekapcsolva (hiányzik az ANTHROPIC_API_KEY), ezért most csak a szólista véd: a legdurvább szavakat
          mentéskor megállítja. A képeket és a finomabb eseteket a kulcs beállítása után nézi meg.
        </p>
      ) : null}

      <div role="group" aria-label="Szűrés" className="flex gap-2">
        {([["open", `Döntésre vár (${open.length})`], ["done", `Eldöntött (${done.length})`]] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors ${filter === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
          {filter === "open" ? "Nincs döntésre váró jelzés." : "Az elmúlt 30 napban nem döntöttél jelzésről."}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {shown.map((flag) => (
            <li key={flag.id}>
              <FlagCard flag={flag} onChange={replace} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function FlagCard({ flag, onChange }: { flag: ModerationFlagView; onChange: (flag: ModerationFlagView) => void }) {
  const [busy, setBusy] = useState<null | "approve" | "remove">(null)
  const [message, setMessage] = useState<string | null>(null)
  const isImage = flag.kind === "boat_image" || flag.kind === "avatar"
  const actionLabel = ACTION_LABELS[flag.action]
  // A két gomb felirata aszerint, mi történt már a tartalommal.
  const [approveLabel, removeLabel] =
    flag.action === "held" ? ["Rendben, újra megjelenhet", "Rejtve marad"] : flag.action === "image_removed" ? ["Téves volt", "Jogos volt"] : isImage ? ["Rendben", "Kép törlése"] : ["Rendben", "Megoldva"]
  const decidedLabel =
    flag.status === "approved" ? "Rendben" : flag.action === "held" ? "Rejtve marad" : flag.action === "image_removed" ? "Kép törölve" : "Megoldva"

  async function decide(action: "approve" | "remove") {
    setBusy(action)
    setMessage(null)
    try {
      const response = await fetch("/api/admin/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: flag.id, action }) })
      const result = (await response.json().catch(() => ({}))) as { error?: string; action?: ModerationFlagView["action"] }
      if (!response.ok) throw new Error(result.error || "A döntést most nem sikerült menteni.")
      onChange({ ...flag, status: action === "approve" ? "approved" : "removed", action: result.action ?? flag.action, decidedAt: new Date().toISOString() })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "A döntést most nem sikerült menteni.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-ink">{flag.kindLabel}</span>
        {flag.categories.map((category) => (
          <span key={category} className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive">{categoryLabel(category, isImage)}</span>
        ))}
        <span className="text-muted-foreground">{timeFormat.format(new Date(flag.createdAt))}</span>
      </header>

      <div className="flex flex-col gap-1 text-sm">
        {flag.title ? <p className="font-semibold text-foreground">{flag.title}</p> : null}
        {flag.owner ? (
          <p title={[flag.owner.name, flag.owner.email].filter(Boolean).join(" · ")} className="min-w-0 truncate text-muted-foreground">
            {[flag.owner.name, flag.owner.email].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>

      {isImage ? (
        flag.action === "image_removed" ? (
          <p className="text-sm text-muted-foreground">A kép már nincs meg, mert töröltük.</p>
        ) : flag.excerpt ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={flag.excerpt} alt="A jelzett kép" className="max-h-72 w-auto self-start rounded-xl border border-border object-contain" />
        ) : null
      ) : flag.excerpt ? (
        <blockquote className="whitespace-pre-line break-words rounded-xl border-l-4 border-border bg-secondary/50 px-4 py-3 text-[15px] leading-relaxed text-foreground">{flag.excerpt}</blockquote>
      ) : null}

      {flag.reason ? (
        <p className="flex items-start gap-1.5 text-sm leading-relaxed text-foreground/85">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          {flag.reason}
        </p>
      ) : null}
      {actionLabel ? <p className="text-sm font-semibold text-foreground">{actionLabel}</p> : null}

      {flag.status === "open" ? (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void decide("approve")}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {busy === "approve" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
              {approveLabel}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void decide("remove")}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {removeLabel}
            </button>
            {flag.link ? (
              <a href={flag.link} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-brand-ink hover:underline">
                <ExternalLink className="size-4" aria-hidden="true" />
                Megnyitás
              </a>
            ) : null}
          </div>
          {!isImage && flag.kind !== "listing" ? <p className="text-xs text-muted-foreground">A szöveget a Platformkezelésben javíthatod vagy törölheted, utána jelöld megoldottnak.</p> : null}
          {flag.action === "image_removed" ? <p className="text-xs text-muted-foreground">A törölt képet nem lehet visszaállítani; ha téves volt, a tulajdonos újra feltöltheti.</p> : null}
          {message ? <p role="status" className="text-sm text-destructive">{message}</p> : null}
        </>
      ) : (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          {decidedLabel}
          {flag.decidedAt ? ` · ${timeFormat.format(new Date(flag.decidedAt))}` : ""}
        </p>
      )}
    </article>
  )
}
