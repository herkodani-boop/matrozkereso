"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, CheckCircle2, Clapperboard, Copy, ExternalLink, ImageOff, LoaderCircle, RotateCcw, Save, Send, Sparkles, Trash2 } from "lucide-react"
import type { MarketingAction, MarketingDraftView, MarketingStatus } from "@/lib/marketing-types"

// Az admin oldal Marketing része: Claude heti posztvázlatai a Facebook-oldalra (lib/marketing-agent.ts). A szöveget
// átírhatod, kimásolhatod, elvetheted, új vázlatot kérhetsz, vagy kiteheted. Magától semmi nem kerül ki: a „Kiteszem”
// gomb is csak a második, megerősítő kattintásra posztol.

const timeFormat = new Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" })

type Facebook = { ready: true } | { ready: false; reason: string }
type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; drafts: MarketingDraftView[]; aiReady: boolean; facebook: Facebook }

const FILTERS: { value: MarketingStatus; label: string; empty: string }[] = [
  { value: "vazlat", label: "Vár", empty: "Nincs váró vázlat. Claude szerda este ír újakat." },
  { value: "kiteve", label: "Kitett", empty: "Még nincs kitett poszt." },
  { value: "elvetve", label: "Elvetett", empty: "Nincs elvetett vázlat." },
]

async function post(payload: Record<string, unknown>) {
  const response = await fetch("/api/admin/marketing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
  const result = (await response.json().catch(() => ({}))) as { error?: string; url?: string }
  if (!response.ok) throw new Error(result.error || "A műveletet most nem sikerült elvégezni.")
  return result
}

export function MarketingDrafts() {
  const [state, setState] = useState<LoadState>({ status: "loading" })
  const [filter, setFilter] = useState<MarketingStatus>("vazlat")
  const [requestNote, setRequestNote] = useState<string | null>(null)
  const [requesting, setRequesting] = useState(false)

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/marketing", { cache: "no-store" })
      const result = (await response.json().catch(() => ({}))) as { drafts?: MarketingDraftView[]; aiReady?: boolean; facebook?: Facebook; error?: string }
      if (!response.ok || !result.drafts) throw new Error(result.error || "A vázlatokat most nem sikerült betölteni.")
      setState({ status: "ready", drafts: result.drafts, aiReady: Boolean(result.aiReady), facebook: result.facebook ?? { ready: false, reason: "" } })
    } catch (error) {
      setState((previous) => (previous.status === "ready" ? previous : { status: "error", message: error instanceof Error ? error.message : "A vázlatokat most nem sikerült betölteni." }))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (state.status === "loading") {
    return (
      <div role="status" className="flex items-center gap-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Vázlatok betöltése…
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

  // Elöl a legkorábbra javasolt; ami időpont nélküli, a végén.
  const shown = state.drafts
    .filter((draft) => draft.status === filter)
    .sort((first, second) => (filter === "vazlat" ? (first.suggestedAt ?? "9").localeCompare(second.suggestedAt ?? "9") : (second.decidedAt ?? "").localeCompare(first.decidedAt ?? "")))
  const count = (status: MarketingStatus) => state.drafts.filter((draft) => draft.status === status).length
  const replace = (updated: MarketingDraftView) =>
    setState((previous) => (previous.status === "ready" ? { ...previous, drafts: previous.drafts.map((draft) => (draft.id === updated.id ? updated : draft)) } : previous))

  async function requestDrafts() {
    setRequesting(true)
    setRequestNote(null)
    try {
      await post({ action: "generate" })
      setRequestNote("Claude dolgozik rajta, egy-két perc múlva frissítsd az oldalt.")
    } catch (error) {
      setRequestNote(error instanceof Error ? error.message : "Most nem sikerült vázlatot kérni.")
    } finally {
      setRequesting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {!state.aiReady ? (
        <p className="rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-muted-foreground">
          Claude még nincs bekapcsolva (hiányzik az ANTHROPIC_API_KEY), ezért most nem készül vázlat.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Szűrés" className="flex flex-wrap gap-2">
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors ${filter === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`}
            >
              {label} ({count(value)})
            </button>
          ))}
        </div>
        {state.aiReady ? (
          <button
            type="button"
            disabled={requesting}
            onClick={() => void requestDrafts()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            {requesting ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
            Új vázlatcsomag
          </button>
        ) : null}
      </div>
      {requestNote ? <p role="status" className="text-sm text-muted-foreground">{requestNote}</p> : null}

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">{FILTERS.find((item) => item.value === filter)?.empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {shown.map((draft) => (
            <li key={draft.id}>
              <DraftCard draft={draft} aiReady={state.aiReady} facebook={state.facebook} onChange={replace} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DraftCard({ draft, aiReady, facebook, onChange }: { draft: MarketingDraftView; aiReady: boolean; facebook: Facebook; onChange: (draft: MarketingDraftView) => void }) {
  const [body, setBody] = useState(draft.body)
  const [withImage, setWithImage] = useState(Boolean(draft.image))
  const [busy, setBusy] = useState<null | MarketingAction | "copy">(null)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const open = draft.status === "vazlat"
  const isPost = draft.kind === "post"
  const changed = body.trim() !== draft.body || withImage !== Boolean(draft.image)
  const tooShort = body.trim().length < 3

  async function act(action: MarketingAction) {
    setBusy(action)
    setMessage(null)
    try {
      const result = await post({ id: draft.id, action, body, image: withImage ? draft.image : null })
      const now = new Date().toISOString()
      const saved = { ...draft, body: body.trim(), image: withImage ? draft.image : null, imageUrl: withImage ? draft.imageUrl : null }
      if (action === "save") {
        onChange(saved)
        setMessage("Elmentve.")
      } else if (action === "discard") onChange({ ...saved, status: "elvetve", decidedAt: now })
      else if (action === "mark_posted" || action === "publish") onChange({ ...saved, status: "kiteve", decidedAt: now, fbPostUrl: result.url ?? null })
      else setMessage("Claude dolgozik rajta, egy-két perc múlva frissítsd az oldalt.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "A műveletet most nem sikerült elvégezni.")
    } finally {
      setBusy(null)
      setConfirming(false)
    }
  }

  async function copy() {
    const text = draft.link && !body.includes(draft.link) ? `${body.trim()}\n\n👉 ${draft.link}` : body.trim()
    try {
      await navigator.clipboard.writeText(text)
      setMessage("Kimásolva. Kitétel után nyomd meg a „Kitettem” gombot.")
    } catch {
      setMessage("A másolás nem sikerült; jelöld ki a szöveget kézzel.")
    }
  }

  const button = "inline-flex h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${isPost ? "bg-brand-soft text-brand-ink" : "bg-brand-orange/15 text-foreground"}`}>
          {isPost ? null : <Clapperboard className="size-3.5" aria-hidden="true" />}
          {isPost ? "Poszt" : "Reel-ötlet"}
        </span>
        <span className="text-muted-foreground">
          {open ? (draft.suggestedAt ? `Javasolt: ${timeFormat.format(new Date(draft.suggestedAt))}` : "Időpont nélkül") : draft.decidedAt ? `${draft.status === "kiteve" ? "Kitéve" : "Elvetve"}: ${timeFormat.format(new Date(draft.decidedAt))}` : null}
        </span>
      </header>

      {open && draft.checkNote ? (
        <p className="flex items-start gap-2 rounded-xl border border-brand-orange/40 bg-brand-orange/10 px-3 py-2 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {draft.checkNote}
        </p>
      ) : null}

      {open ? (
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          {isPost ? "Szöveg" : "Forgatókönyv és szöveg"}
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={isPost ? 9 : 12}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] font-normal leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-brand-ink"
          />
        </label>
      ) : (
        <p className="whitespace-pre-line break-words rounded-xl bg-secondary/50 px-4 py-3 text-[15px] leading-relaxed text-foreground/85">{draft.body}</p>
      )}

      {open && (draft.link || draft.imageHint || draft.image) ? (
        <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-start">
          {isPost && draft.image && withImage && draft.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- az előnézet a posztba kerülő kép pontos címe
            <img src={draft.imageUrl} alt="A poszt képe" className="aspect-[1.91/1] w-full rounded-xl border border-border object-cover sm:w-48" />
          ) : null}
          <div className="flex min-w-0 flex-col gap-1.5">
            {draft.imageHint ? <p className="text-foreground/85"><span className="font-semibold">Kép: </span>{draft.imageHint}</p> : null}
            {isPost && draft.image ? (
              <label className="flex items-center gap-2 text-foreground">
                <input type="checkbox" checked={withImage} onChange={(event) => setWithImage(event.target.checked)} className="size-4 accent-[var(--primary)]" />
                A javasolt képpel
              </label>
            ) : null}
            {isPost && draft.image && !draft.imageUrl ? (
              <p className="flex items-center gap-1.5 text-muted-foreground"><ImageOff className="size-4" aria-hidden="true" />A kép már nem elérhető (a hirdetés lezárult), kép nélkül megy ki.</p>
            ) : null}
            {draft.link ? (
              <p className="min-w-0 break-all text-foreground/85"><span className="font-semibold">Link: </span><a href={draft.link} target="_blank" rel="noreferrer" className="underline underline-offset-2">{draft.link}</a></p>
            ) : null}
          </div>
        </div>
      ) : null}

      {open ? (
        <>
          {confirming ? (
            <div role="group" aria-label="Kitétel megerősítése" className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm">
              <p className="font-semibold text-foreground">Kiteszed most a Matrózkereső Facebook-oldalára? A poszt azonnal nyilvános lesz.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy !== null || tooShort} onClick={() => void act("publish")} className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {busy === "publish" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
                  Igen, kiteszem
                </button>
                <button type="button" disabled={busy !== null} onClick={() => setConfirming(false)} className={button}>
                  Mégse
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {isPost ? (
                <button
                  type="button"
                  disabled={busy !== null || tooShort || !facebook.ready}
                  title={facebook.ready ? undefined : facebook.reason}
                  onClick={() => setConfirming(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  <Send className="size-4" aria-hidden="true" />
                  Kiteszem
                </button>
              ) : null}
              <button type="button" disabled={busy !== null || tooShort} onClick={() => void copy()} className={button}>
                <Copy className="size-4" aria-hidden="true" />
                Másolás
              </button>
              <button type="button" disabled={busy !== null || tooShort} onClick={() => void act("mark_posted")} className={button}>
                {busy === "mark_posted" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
                Kitettem
              </button>
              {changed ? (
                <button type="button" disabled={busy !== null || tooShort} onClick={() => void act("save")} className={button}>
                  {busy === "save" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                  Mentés
                </button>
              ) : null}
              {aiReady ? (
                <button type="button" disabled={busy !== null} onClick={() => void act("regenerate")} className={button}>
                  <Sparkles className="size-4" aria-hidden="true" />
                  Új vázlat
                </button>
              ) : null}
              <button type="button" disabled={busy !== null} onClick={() => void act("discard")} className={button}>
                <Trash2 className="size-4" aria-hidden="true" />
                Elvetés
              </button>
            </div>
          )}
          {isPost && !facebook.ready ? <p className="text-xs text-muted-foreground">A Kiteszem gomb le van tiltva: {facebook.reason}</p> : null}
          {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
        </>
      ) : draft.fbPostUrl ? (
        <a href={draft.fbPostUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink underline underline-offset-2">
          <ExternalLink className="size-4" aria-hidden="true" />
          A poszt a Facebookon
        </a>
      ) : null}
    </article>
  )
}
