"use client"

import { useCallback, useEffect, useState } from "react"
import { Ban, CheckCircle2, ExternalLink, LoaderCircle, RotateCcw, UserX, XCircle } from "lucide-react"
import type { UserReportView } from "@/lib/user-report"

// Az admin oldal Bejelentések részének teteje: a felhasználók bejelentései. Érvényes bejelentésnél a fiók egy
// lépésben letiltható; a letiltott fiók a Felhasználók között a Visszaállítás gombbal állítható vissza.

const timeFormat = new Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" })

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; reports: UserReportView[] }

export function UserReportsQueue() {
  const [state, setState] = useState<LoadState>({ status: "loading" })
  const [filter, setFilter] = useState<"open" | "done">("open")

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/user-reports", { cache: "no-store" })
      const result = (await response.json().catch(() => ({}))) as { reports?: UserReportView[]; error?: string }
      if (!response.ok || !result.reports) throw new Error(result.error || "A felhasználó-bejelentéseket most nem sikerült betölteni.")
      setState({ status: "ready", reports: result.reports })
    } catch (error) {
      setState({ status: "error", message: error instanceof Error ? error.message : "A felhasználó-bejelentéseket most nem sikerült betölteni." })
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- adatlekérés: az állapotot a válasz után a load állítja
    void load()
  }, [load])

  if (state.status === "loading") {
    return (
      <div role="status" className="flex items-center gap-2 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Felhasználó-bejelentések betöltése…
      </div>
    )
  }
  if (state.status === "error") {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-card p-5 text-sm text-destructive">
        {state.message}
        <button type="button" onClick={() => void load()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 font-medium text-foreground hover:bg-muted">
          <RotateCcw className="size-4" aria-hidden="true" />
          Újra
        </button>
      </div>
    )
  }

  const open = state.reports.filter((report) => report.status === "pending")
  const done = state.reports.filter((report) => report.status !== "pending")
  const shown = filter === "open" ? open : done

  return (
    <section aria-labelledby="user-reports-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="user-reports-title" className="text-lg font-semibold">Felhasználók bejelentései</h2>
        <div role="group" aria-label="Felhasználó-bejelentések szűrése" className="flex gap-2">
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
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
          {filter === "open" ? "Nincs döntésre váró felhasználó-bejelentés." : "Az elmúlt 30 napban nem döntöttél felhasználó-bejelentésről."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((report) => (
            <li key={report.id}>
              <ReportCard report={report} onDecided={() => void load()} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ReportCard({ report, onDecided }: { report: UserReportView; onDecided: () => void }) {
  const [busy, setBusy] = useState<null | "invalid" | "valid" | "ban">(null)
  const [confirmBan, setConfirmBan] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function decide(choice: "invalid" | "valid" | "ban") {
    setBusy(choice)
    setMessage(null)
    try {
      const response = await fetch("/api/admin/user-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: report.id, decision: choice === "invalid" ? "invalid" : "valid", ban: choice === "ban" }),
      })
      const result = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(result.error || "A döntést most nem sikerült menteni.")
      onDecided()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "A döntést most nem sikerült menteni.")
      setBusy(null)
    }
  }

  const decided = report.status === "valid" ? "Érvényes" : report.status === "invalid" ? "Érvénytelen" : null

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive">{report.reasonLabel}</span>
        {report.contextLabel ? <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-ink">{report.contextLabel}</span> : null}
        {report.reported.banned ? <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Letiltva</span> : null}
        <span className="text-muted-foreground">{timeFormat.format(new Date(report.createdAt))}</span>
      </header>

      <div className="flex min-w-0 flex-col gap-1 text-sm">
        <p className="font-semibold text-foreground">{report.reported.name}</p>
        {report.reported.email ? <p className="min-w-0 truncate text-muted-foreground" title={report.reported.email}>{report.reported.email}</p> : null}
        <p className="text-muted-foreground">
          {report.reported.reportCount > 1 ? `Összesen ${report.reported.reportCount} bejelentés érkezett rá.` : "Ez az első bejelentés rá."}
        </p>
      </div>

      {report.details ? (
        <blockquote className="whitespace-pre-line break-words rounded-xl border-l-4 border-border bg-secondary/50 px-4 py-3 text-[15px] leading-relaxed text-foreground">{report.details}</blockquote>
      ) : null}

      <p className="min-w-0 break-words text-sm text-muted-foreground">
        Bejelentő: {[report.reporter.name, report.reporter.email].filter(Boolean).join(" · ")}
        {report.blockedByReporter ? " · le is tiltotta" : ""}
      </p>
      {report.listing ? (
        <a href={`/hirdetes/${report.listing.id}`} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1.5 self-start text-sm font-medium text-brand-ink hover:underline">
          <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{report.listing.title}</span>
        </a>
      ) : null}

      {report.status === "pending" ? (
        <>
          {confirmBan ? (
            <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <p>
                {report.reported.name} nem tud többet belépni, a hajói, hirdetései és eseményei eltűnnek. A rá váró többi bejelentés is
                lezárul. A Felhasználók között a Visszaállítás gombbal mindez visszaállítható.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy !== null} onClick={() => void decide("ban")} className="inline-flex h-11 items-center gap-2 rounded-lg bg-destructive/15 px-4 text-sm font-semibold text-destructive hover:bg-destructive/25 disabled:opacity-50 dark:bg-destructive/25 dark:hover:bg-destructive/35">
                  {busy === "ban" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Ban className="size-4" aria-hidden="true" />}
                  Letiltom
                </button>
                <button type="button" disabled={busy !== null} onClick={() => setConfirmBan(false)} className="inline-flex h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted disabled:opacity-50">
                  Mégse
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy !== null} onClick={() => void decide("valid")} className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {busy === "valid" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
                Érvényes
              </button>
              {!report.reported.banned ? (
                <button type="button" disabled={busy !== null} onClick={() => setConfirmBan(true)} className="inline-flex h-11 items-center gap-2 rounded-lg border border-destructive/40 px-4 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50">
                  <UserX className="size-4" aria-hidden="true" />
                  Érvényes, letiltom
                </button>
              ) : null}
              <button type="button" disabled={busy !== null} onClick={() => void decide("invalid")} className="inline-flex h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50">
                {busy === "invalid" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <XCircle className="size-4" aria-hidden="true" />}
                Érvénytelen
              </button>
            </div>
          )}
          {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
        </>
      ) : (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          {decided}
          {report.reviewedAt ? ` · ${timeFormat.format(new Date(report.reviewedAt))}` : ""}
        </p>
      )}
    </article>
  )
}
