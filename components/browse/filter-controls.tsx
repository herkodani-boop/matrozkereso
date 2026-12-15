"use client"

import { ALL, type CommitmentCounts, type SortMode } from "@/lib/browse-listings"
import { CREW_ROLES } from "@/lib/crew-roles"

// A Szabad helyek szűrői: telefonon az alulról nyíló panelben, gépen a bal oldali oszlopban. Minden változás azonnal
// érvényes; a panel gombja csak bezár.

export const COMMITMENT_OPTIONS = [
  { value: ALL, label: "Mind", countKey: "all" },
  { value: "egy-verseny", label: "Egy alkalom", countKey: "egy-verseny" },
  { value: "szezon", label: "Egész szezon", countKey: "szezon" },
] as const

const SORT_OPTIONS: { value: SortMode; label: string; short: string }[] = [
  { value: "soon", label: "Legközelebbi esemény", short: "Legközelebbi" },
  { value: "newest", label: "Legújabb", short: "Legújabb" },
]

// A szint kapcsolója: vendégnek „Csak kezdőbarát” (?level=kezdo); a belépett matróznak „Csak nekem illők”, kezdőnél
// ?level=kezdo, haladónál ?level=halado (legfeljebb haladó).
export type LevelToggle = { label: string; value: string }

export const BEGINNER_TOGGLE: LevelToggle = { label: "Csak kezdőbarát", value: "kezdo" }

// Kapcsoló (role="switch"): a szűrőkben és a belépett matróz szint-sávjában.
export function LevelSwitch({ toggle, level, onLevel, labelledBy }: { toggle: LevelToggle; level: string; onLevel: (value: string) => void; labelledBy: string }) {
  const on = level === toggle.value
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      onClick={() => onLevel(on ? ALL : toggle.value)}
      className="inline-flex h-10 w-14 shrink-0 items-center justify-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-ink"
    >
      <span className={`relative h-8 w-13 rounded-full border transition-colors ${on ? "border-brand bg-brand" : "border-border bg-secondary"}`}>
        <span aria-hidden="true" className={`absolute top-1/2 size-6 -translate-y-1/2 rounded-full shadow-sm transition-all ${on ? "left-6 bg-background" : "left-0.5 bg-muted-foreground"}`} />
      </span>
    </button>
  )
}

export type FilterControlsProps = {
  variant: "sheet" | "aside"
  commitment: string
  posts: string[]
  level: string
  levelToggle: LevelToggle
  sort: SortMode
  counts: CommitmentCounts | null
  onCommitment: (value: string) => void
  onTogglePost: (value: string) => void
  onLevel: (value: string) => void
  onSort: (value: SortMode) => void
}

const groupLabel = "text-sm font-semibold text-muted-foreground"

export function FilterControls(props: FilterControlsProps) {
  const { variant, commitment, posts, level, sort, counts } = props
  return (
    <>
      <div className="flex flex-col gap-2">
        <span id={`${variant}-commitment`} className={groupLabel}>Mire szól?</span>
        {variant === "sheet" ? (
          <div role="group" aria-labelledby={`${variant}-commitment`} className="grid grid-cols-3 overflow-hidden rounded-xl border border-border">
            {COMMITMENT_OPTIONS.map((option, index) => {
              const selected = commitment === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => props.onCommitment(option.value)}
                  className={`h-11 px-1 text-sm font-semibold transition-colors ${index > 0 ? "border-l border-border" : ""} ${selected ? "bg-brand text-white" : "bg-background text-foreground hover:bg-muted"}`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        ) : (
          <div role="group" aria-labelledby={`${variant}-commitment`} className="flex flex-col gap-1">
            {COMMITMENT_OPTIONS.map((option) => {
              const selected = commitment === option.value
              const count = counts?.[option.countKey]
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => props.onCommitment(option.value)}
                  className={`flex h-10 items-center justify-between rounded-lg px-3 text-left text-[15px] font-semibold transition-colors ${selected ? "bg-brand text-white" : "text-foreground hover:bg-muted"}`}
                >
                  {option.label}
                  {count !== undefined ? <span className={`font-medium ${selected ? "text-white" : "text-muted-foreground"}`}>{count}</span> : null}
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span id={`${variant}-posts`} className={groupLabel}>Mit vállalnál?</span>
        <div role="group" aria-labelledby={`${variant}-posts`} className="flex flex-wrap gap-2">
          {CREW_ROLES.map((role) => {
            const selected = posts.includes(role.value)
            return (
              <button
                key={role.value}
                type="button"
                aria-pressed={selected}
                title={role.term}
                onClick={() => props.onTogglePost(role.value)}
                className={`inline-flex h-10 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                  selected ? "border-brand bg-brand text-white" : "border-border bg-background text-foreground hover:border-brand/50"
                }`}
              >
                {role.shortLabel}
              </button>
            )
          })}
        </div>
        <p className="text-[13px] text-muted-foreground">A „Bármit, segítek” hirdetések minden posztnál megjelennek.</p>
      </div>

      <div className={`flex items-center justify-between gap-3 ${variant === "aside" ? "border-t border-border pt-4" : ""}`}>
        <span id={`${variant}-level`} className="font-semibold text-foreground">{props.levelToggle.label}</span>
        <LevelSwitch toggle={props.levelToggle} level={level} onLevel={props.onLevel} labelledBy={`${variant}-level`} />
      </div>

      <div className="flex flex-col gap-2">
        <span id={`${variant}-sort`} className={groupLabel}>Rendezés</span>
        <div role="group" aria-labelledby={`${variant}-sort`} className="flex flex-wrap gap-2">
          {SORT_OPTIONS.map((option) => {
            const selected = sort === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => props.onSort(option.value)}
                className={`inline-flex h-10 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                  selected ? "border-brand-ink bg-brand-soft text-brand-ink" : "border-border bg-background text-foreground hover:border-brand/50"
                }`}
              >
                {variant === "aside" ? option.short : option.label}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}
