"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, LoaderCircle, RotateCcw, Send, Sparkles, XCircle } from "lucide-react"
import { SUPPORT_CATEGORY_LABELS, type SupportTicketView } from "@/lib/support-types"

// Az admin oldal Ügyfélszolgálat része: a visszajelzések Claude besorolásával és válaszvázlatával. A vázlatot átírhatod,
// elküldheted, vagy lezárhatod a jegyet válasz nélkül. Semmi nem megy ki jóváhagyás nélkül.

const timeFormat = new Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" })

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; tickets: SupportTicketView[]; aiReady: boolean }
type Filter = "open" | "done"

const isOpen = (ticket: SupportTicketView) => ticket.status === "new" || ticket.status === "draft"

export function SupportInbox() {
  const [state, setState] = useState<LoadState>({ status: "loading" })
  const [filter, setFilter] = useState<Filter>("open")

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/support", { cache: "no-store" })
      const result = (await response.json().catch(() => ({}))) as { tickets?: SupportTicketView[]; aiReady?: boolean; error?: string }
      if (!response.ok || !result.tickets) throw new Error(result.error || "A jegyeket most nem sikerült betölteni.")
      setState({ status: "ready", tickets: result.tickets, aiReady: Boolean(result.aiReady) })
    } catch (error) {
      setState((previous) => (previous.status === "ready" ? previous : { status: "error", message: error instanceof Error ? error.message : "A jegyeket most nem sikerült betölteni." }))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (state.status === "loading") {
    return (
      <div role="status" className="flex items-center gap-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Visszajelzések betöltése…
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

  // Elöl a sürgős, aztán ami már jóváhagyható (van vázlata), azon belül a legújabb.
  const open = state.tickets
    .filter(isOpen)
    .sort((first, second) => Number(second.urgent) - Number(first.urgent) || Number(Boolean(second.draftReply)) - Number(Boolean(first.draftReply)) || second.createdAt.localeCompare(first.createdAt))
  const done = state.tickets.filter((ticket) => !isOpen(ticket))
  const shown = filter === "open" ? open : done
  const replace = (updated: SupportTicketView) =>
    setState((previous) => (previous.status === "ready" ? { ...previous, tickets: previous.tickets.map((ticket) => (ticket.id === updated.id ? updated : ticket)) } : previous))

  return (
    <div className="flex flex-col gap-4">
      {!state.aiReady ? (
        <p className="rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-muted-foreground">
          Claude még nincs bekapcsolva (hiányzik az ANTHROPIC_API_KEY), ezért a visszajelzésekhez most nem készül vázlat. Válaszolni így is tudsz: írd meg a választ, és küldd el.
        </p>
      ) : null}

      <div role="group" aria-label="Szűrés" className="flex gap-2">
        {([["open", `Jóváhagyásra vár (${open.length})`], ["done", `Lezárt (${done.length})`]] as const).map(([value, label]) => (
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
          {filter === "open" ? "Nincs jóváhagyásra váró visszajelzés." : "Még nincs lezárt visszajelzés."}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {shown.map((ticket) => (
            <li key={ticket.id}>
              <TicketCard ticket={ticket} aiReady={state.aiReady} onChange={replace} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TicketCard({ ticket, aiReady, onChange }: { ticket: SupportTicketView; aiReady: boolean; onChange: (ticket: SupportTicketView) => void }) {
  const [reply, setReply] = useState(ticket.draftReply ?? "")
  const [busy, setBusy] = useState<null | "send" | "close" | "draft">(null)
  const [message, setMessage] = useState<string | null>(null)
  const canReply = Boolean(ticket.feedback?.email)
  const open = isOpen(ticket)

  async function act(action: "send" | "close" | "draft") {
    setBusy(action)
    setMessage(null)
    try {
      const response = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ticket.id, action, reply }),
      })
      const result = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(result.error || "A műveletet most nem sikerült elvégezni.")
      const now = new Date().toISOString()
      if (action === "send") onChange({ ...ticket, status: "sent", sentReply: reply.trim(), decidedAt: now })
      else if (action === "close") onChange({ ...ticket, status: "closed", decidedAt: now })
      else setMessage("Claude dolgozik rajta, pár perc múlva frissítsd az oldalt.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "A műveletet most nem sikerült elvégezni.")
    } finally {
      setBusy(null)
    }
  }

  const category = ticket.category ? SUPPORT_CATEGORY_LABELS[ticket.category] ?? ticket.category : null
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-center gap-2 text-sm">
        {ticket.urgent ? <span className="rounded-full bg-brand-orange/15 px-2.5 py-0.5 text-xs font-semibold text-foreground">Sürgős</span> : null}
        {category ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ticket.category === "hiba" ? "bg-destructive/10 text-destructive" : "bg-brand-soft text-brand-ink"}`}>{category}</span> : null}
        <span className="text-muted-foreground">
          {timeFormat.format(new Date(ticket.feedback?.createdAt ?? ticket.createdAt))}
          {ticket.feedback?.pagePath ? ` · ${ticket.feedback.pagePath}` : ""}
        </span>
        <span className="min-w-0 truncate text-muted-foreground">{ticket.feedback?.email ?? "névtelen"}</span>
      </header>

      <blockquote className="whitespace-pre-line break-words rounded-xl border-l-4 border-border bg-secondary/50 px-4 py-3 text-[15px] leading-relaxed text-foreground">
        {ticket.feedback?.message ?? "A visszajelzés már nincs meg (a fiókot törölték)."}
      </blockquote>

      {ticket.summary ? (
        <div className="flex flex-col gap-1.5 text-sm leading-relaxed">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <Sparkles className="size-4 text-brand-ink" aria-hidden="true" />
            Claude szerint
          </p>
          <p className="text-foreground/85">{ticket.summary}</p>
          {ticket.operatorNote ? <p className="text-foreground/85"><span className="font-semibold">Teendő: </span>{ticket.operatorNote}</p> : null}
        </div>
      ) : open ? (
        <p className="text-sm text-muted-foreground">
          {ticket.agentError ? `A vázlat nem készült el (${ticket.agentError}).` : aiReady ? "A vázlat még készül." : "Ehhez a visszajelzéshez nem készült vázlat."}
        </p>
      ) : null}

      {open ? (
        <>
          {canReply ? (
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
              Válasz
              <textarea
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                rows={8}
                placeholder="Szia! …"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] font-normal leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand-ink"
              />
            </label>
          ) : (
            <p className="text-sm text-muted-foreground">Névtelen visszajelzés, ezért nem lehet válaszolni rá.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {canReply ? (
              <button
                type="button"
                disabled={busy !== null || reply.trim().length < 3}
                onClick={() => void act("send")}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {busy === "send" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
                Válasz küldése
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void act("close")}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              <XCircle className="size-4" aria-hidden="true" />
              Lezárás válasz nélkül
            </button>
            {aiReady ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void act("draft")}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                {ticket.draftReply ? "Új vázlat" : "Vázlat kérése"}
              </button>
            ) : null}
          </div>
          {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
        </>
      ) : (
        <div className="flex flex-col gap-1.5 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <CheckCircle2 className="size-4 text-brand-ink" aria-hidden="true" />
            {ticket.status === "sent" ? "Válasz elküldve" : "Lezárva válasz nélkül"}
            {ticket.decidedAt ? <span className="font-normal text-muted-foreground">· {timeFormat.format(new Date(ticket.decidedAt))}</span> : null}
          </p>
          {ticket.sentReply ? <p className="whitespace-pre-line break-words rounded-xl bg-secondary/50 px-4 py-3 leading-relaxed text-foreground/85">{ticket.sentReply}</p> : null}
        </div>
      )}
    </article>
  )
}
