"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, CheckCircle2, Flag, LoaderCircle, RotateCcw } from "lucide-react"
import { ANSWER_DAYS, JOIN_DAYS, TRIAL_TARGET, type AdminStats, type Ratio } from "@/lib/admin-stats"

// Az admin oldal Statisztikák nézete: fent a próbaüzem két mércéje a céllal, alatta a forgalom és az üzemeltetés.

const numberFormat = new Intl.NumberFormat("hu-HU")
const timeFormat = new Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" })
const dayFormat = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: "Europe/Budapest" })

const format = (value: number) => numberFormat.format(value)
const percent = ({ part, whole }: Ratio) => Math.round((part / whole) * 100)

type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; stats: AdminStats }

export function AdminStatistics({ onOpenReports }: { onOpenReports: () => void }) {
  const [state, setState] = useState<LoadState>({ status: "loading" })
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    setRefreshing(true)
    try {
      const response = await fetch("/api/admin/stats", { cache: "no-store" })
      const result = (await response.json().catch(() => ({}))) as AdminStats & { error?: string }
      if (!response.ok) throw new Error(result.error || "A statisztikát most nem sikerült betölteni.")
      setState({ status: "ready", stats: result })
    } catch (error) {
      // Frissítési hibánál a korábbi számok maradnak.
      setState((previous) => (previous.status === "ready" ? previous : { status: "error", message: error instanceof Error ? error.message : "A statisztikát most nem sikerült betölteni." }))
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (state.status === "loading") {
    return (
      <div role="status" className="flex items-center gap-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Statisztika betöltése…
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

  const { stats } = state
  return (
    <div className={`flex flex-col gap-8 transition-opacity ${refreshing ? "opacity-60" : ""}`}>
      <div className="-mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>Frissítve: {timeFormat.format(new Date(stats.generatedAt))}</span>
        <button type="button" onClick={() => void load()} disabled={refreshing} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 font-medium text-foreground hover:bg-muted disabled:opacity-60">
          <RotateCcw className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          Frissítés
        </button>
      </div>

      <section aria-labelledby="stats-trial" className="flex flex-col gap-3">
        <SectionTitle id="stats-trial" title="A próbaüzem mércéi" note={`Cél: ${Math.round(TRIAL_TARGET * 100)}%. Az elmúlt 60 nap meghívói és eseményei.`} />
        <div className="grid gap-4 md:grid-cols-2">
          <MeterCard
            title={`Belépés a meghívó után ${JOIN_DAYS} napon belül`}
            ratio={stats.invites}
            detail={(ratio) => `${format(ratio.part)} / ${format(ratio.whole)} e-mailben meghívott lépett be`}
            empty="Még nincs legalább egy hete kiküldött e-mailes meghívó."
            extra={`Linkkel csatlakozott az elmúlt 30 napban: ${format(stats.invites.linkJoins30)}${stats.invites.pendingRequests > 0 ? ` · jóváhagyásra vár: ${format(stats.invites.pendingRequests)}` : ""}`}
          />
          <MeterCard
            title={`Válasz az eseményre ${ANSWER_DAYS} napon belül`}
            ratio={stats.answers.onTime}
            detail={(ratio) => `${format(ratio.part)} / ${format(ratio.whole)} várt válasz, ${format(stats.answers.events)} eseményen`}
            empty="Még nincs legalább 5 napja felvett esemény csapattagokkal."
            extra={stats.answers.answered.whole > 0 ? `Azóta összesen válaszolt: ${percent(stats.answers.answered)}%` : undefined}
          />
        </div>
      </section>

      <section aria-labelledby="stats-traffic" className="flex flex-col gap-3">
        <SectionTitle id="stats-traffic" title="Forgalom" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatTile label="Felhasználók" value={stats.users.total} detail={`+${format(stats.users.new7)} az elmúlt 7 napban, +${format(stats.users.new30)} 30 napban`} />
          <StatTile label="Kapitányok" value={stats.users.captains} detail={`${format(stats.teams.boats)} hajó, ebből ${format(stats.teams.withTeam)} csapattal`} />
          <StatTile label="Csapattagok" value={stats.teams.members} detail={`+${format(stats.teams.joined30)} az elmúlt 30 napban`} />
          <StatTile label="Nyitott hirdetések" value={stats.listings.open} detail={`+${format(stats.listings.new30)} új az elmúlt 30 napban`} />
          <StatTile label="Jelentkezések, 30 nap" value={stats.applications.last30} detail={`${format(stats.applications.accepted30)} elfogadva`} />
          <StatTile label="Döntésre vár" value={stats.applications.pending} detail="jelentkezés a kapitányoknál" />
        </div>
      </section>

      <section aria-labelledby="stats-ops" className="flex flex-col gap-3">
        <SectionTitle id="stats-ops" title="Üzemeltetés" />
        <div className="grid gap-3 md:grid-cols-2">
          <ReportsTile pending={stats.reports.pending} oldestAt={stats.reports.oldestPendingAt} onOpen={onOpenReports} />
          <RunTile run={stats.ops.lastRun} />
          <StatTile label="Hibák, 24 óra" value={stats.ops.errors24h} detail="a hibanaplóban (app_errors)" />
          <StatTile label="Visszajelzések, 7 nap" value={stats.ops.feedback7d} detail="a legutóbbiak lent" />
        </div>
      </section>

      <section aria-labelledby="stats-feedback" className="flex flex-col gap-3">
        <SectionTitle id="stats-feedback" title="Legutóbbi visszajelzések" />
        {stats.feedback.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">Még nem érkezett visszajelzés.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
            {stats.feedback.map((item) => (
              <li key={`${item.createdAt}-${item.message.slice(0, 20)}`} className="flex flex-col gap-1 p-4">
                <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-foreground">{item.message}</p>
                <p className="break-all text-xs text-muted-foreground">
                  {[item.userEmail ?? "névtelen", item.pagePath, timeFormat.format(new Date(item.createdAt))].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function SectionTitle({ id, title, note }: { id: string; title: string; note?: string }) {
  return (
    <div>
      <h2 id={id} className="text-lg font-semibold text-foreground">{title}</h2>
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </div>
  )
}

function StatTile({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="text-3xl font-semibold tracking-tight text-foreground">{format(value)}</p>
      <p className="text-[13px] leading-snug text-muted-foreground">{detail}</p>
    </div>
  )
}

// Arány a próbaüzem céljához mérve. A sáv színe és a felirat együtt mondja meg, elérte-e a célt.
function MeterCard({ title, ratio, detail, empty, extra }: { title: string; ratio: Ratio; detail: (ratio: Ratio) => string; empty: string; extra?: string }) {
  const target = Math.round(TRIAL_TARGET * 100)
  if (ratio.whole === 0) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <p className="text-4xl font-semibold tracking-tight text-muted-foreground">–</p>
        <p className="text-sm text-muted-foreground">{empty}</p>
        {extra ? <p className="text-[13px] text-muted-foreground">{extra}</p> : null}
      </div>
    )
  }
  const value = percent(ratio)
  const reached = value >= target
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-5">
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-4xl font-semibold tracking-tight text-foreground">{value}%</p>
        <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${reached ? "text-success-ink" : "text-attention-ink"}`}>
          {reached ? <CheckCircle2 className="size-4" aria-hidden="true" /> : <AlertTriangle className="size-4" aria-hidden="true" />}
          {reached ? "Eléri a célt" : "A cél alatt"}
        </p>
      </div>
      <div role="meter" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-valuetext={`${value}%, cél: ${target}%`} className="relative pt-1 pb-4">
        <div className={`h-2 overflow-hidden rounded-full ${reached ? "bg-brand-soft" : "bg-brand-orange/20"}`}>
          <div className={`h-full rounded-full ${reached ? "bg-brand-ink" : "bg-attention-ink"}`} style={{ width: `${Math.min(100, value)}%` }} />
        </div>
        {/* A cél jele a sávon, alatta a felirata. */}
        <span aria-hidden="true" className="absolute top-0 h-4 w-0.5 -translate-x-1/2 rounded-full bg-foreground/60" style={{ left: `${target}%` }} />
        <span aria-hidden="true" className="absolute top-4 -translate-x-1/2 text-[11px] text-muted-foreground" style={{ left: `${target}%` }}>cél</span>
      </div>
      <p className="text-sm text-foreground">{detail(ratio)}</p>
      {extra ? <p className="text-[13px] text-muted-foreground">{extra}</p> : null}
    </div>
  )
}

function ReportsTile({ pending, oldestAt, onOpen }: { pending: number; oldestAt: string | null; onOpen: () => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <p className="text-sm font-medium text-muted-foreground">Elbírálatlan bejelentések</p>
      <p className="text-3xl font-semibold tracking-tight text-foreground">{format(pending)}</p>
      {pending > 0 ? (
        <>
          <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-attention-ink">
            <Flag className="size-3.5" aria-hidden="true" />
            {oldestAt ? `A legrégebbi ${timeFormat.format(new Date(oldestAt))} óta vár` : "Elbírálásra vár"}
          </p>
          <button type="button" onClick={onOpen} className="mt-2 inline-flex h-10 items-center justify-center self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand/90">
            Elbírálom
          </button>
        </>
      ) : (
        <p className="inline-flex items-center gap-1.5 text-[13px] text-success-ink">
          <CheckCircle2 className="size-3.5" aria-hidden="true" />
          Nincs teendő
        </p>
      )}
    </div>
  )
}

function RunTile({ run }: { run: AdminStats["ops"]["lastRun"] }) {
  const failed = run?.failedSteps ?? []
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <p className="text-sm font-medium text-muted-foreground">Esti futás</p>
      <p className="text-3xl font-semibold tracking-tight text-foreground">{run ? dayFormat.format(new Date(`${run.runOn}T12:00:00Z`)) : "–"}</p>
      {!run ? (
        <p className="text-[13px] text-muted-foreground">Még nem futott.</p>
      ) : !run.finishedAt ? (
        <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-attention-ink">
          <AlertTriangle className="size-3.5" aria-hidden="true" />
          Elindult, de nem fejeződött be
        </p>
      ) : failed.length > 0 ? (
        <p className="inline-flex items-start gap-1.5 text-[13px] font-semibold text-attention-ink">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Hibás lépés: {failed.join(", ")}
        </p>
      ) : (
        <p className="inline-flex items-center gap-1.5 text-[13px] text-success-ink">
          <CheckCircle2 className="size-3.5" aria-hidden="true" />
          Rendben, {timeFormat.format(new Date(run.finishedAt))}
        </p>
      )}
    </div>
  )
}
