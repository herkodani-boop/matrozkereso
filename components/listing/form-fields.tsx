"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CREW_ROLES, MAX_CUSTOM_ROLE_LENGTH, crewRoleLabel } from "@/lib/crew-roles"
import { MAX_APPLICANT_OPTIONS, MAX_CREW_NEEDED, MIN_CREW_NEEDED } from "@/lib/listing"

// A hirdetés feladásának és szerkesztésének közös mezői.

// Keresett posztok: a megszokottak és a kapitány által beírt egyéb. withTerms: a szakszó is látszik a név mellett.
export function RolePicker({ value, onChange, invalid = false, withTerms = false }: { value: string[]; onChange: (next: string[]) => void; invalid?: boolean; withTerms?: boolean }) {
  const [custom, setCustom] = useState("")
  const toggle = (role: string) => onChange(value.includes(role) ? value.filter((item) => item !== role) : [...value, role])
  const customRoles = value.filter((role) => !CREW_ROLES.some((known) => known.value === role))
  const chip = "inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors"

  function addCustom() {
    const name = custom.trim().slice(0, MAX_CUSTOM_ROLE_LENGTH)
    if (!name) return
    if (!value.some((role) => crewRoleLabel(role).toLowerCase() === name.toLowerCase())) onChange([...value, name])
    setCustom("")
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Keresett posztok" className={`flex flex-wrap gap-2 rounded-lg ${invalid ? "outline outline-1 outline-offset-4 outline-destructive" : ""}`}>
        {CREW_ROLES.map((role) => {
          const selected = value.includes(role.value)
          return (
            <button key={role.value} type="button" aria-pressed={selected} title={role.help} onClick={() => toggle(role.value)} className={`${chip} ${selected ? "border-brand bg-brand text-white" : "border-border bg-card text-foreground hover:border-brand/50"}`}>
              {role.label}
              {withTerms ? <span className={`text-xs font-normal ${selected ? "text-white/75" : "text-muted-foreground"}`}>{role.term}</span> : null}
            </button>
          )
        })}
        {customRoles.map((role) => (
          <button key={role} type="button" aria-label={`${role} törlése`} onClick={() => toggle(role)} className={`${chip} border-brand bg-brand text-white`}>
            {role}
            <span aria-hidden="true" className="text-white/75">×</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label="Egyéb poszt neve"
          value={custom}
          maxLength={MAX_CUSTOM_ROLE_LENGTH}
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return
            event.preventDefault()
            addCustom()
          }}
          placeholder="Egyéb poszt, pl. fotós, szerelő"
          className="h-11"
        />
        <Button type="button" variant="outline" className="h-11" onClick={addCustom} disabled={!custom.trim()}>Hozzáadás</Button>
      </div>
    </div>
  )
}

export function CrewCountStepper({ value, onChange, labelledBy }: { value: number; onChange: (next: number) => void; labelledBy: string }) {
  const step = (change: number) => onChange(Math.min(MAX_CREW_NEEDED, Math.max(MIN_CREW_NEEDED, value + change)))
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex items-center gap-1.5">
      <Button type="button" variant="outline" className="h-11 w-11 text-lg" aria-label="Eggyel kevesebb" disabled={value <= MIN_CREW_NEEDED} onClick={() => step(-1)}>−</Button>
      <span className="w-8 text-center text-lg font-bold text-foreground" aria-live="polite">{value}</span>
      <Button type="button" variant="outline" className="h-11 w-11 text-lg" aria-label="Eggyel több" disabled={value >= MAX_CREW_NEEDED} onClick={() => step(1)}>+</Button>
    </div>
  )
}

// A jelentkezők korlátja; az elutasítottak nem számítanak bele.
export function MaxApplicantsPicker({ value, onChange, labelledBy, showPro = false }: { value: number | null; onChange: (next: number | null) => void; labelledBy: string; showPro?: boolean }) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className={`grid gap-2 ${showPro ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-4"}`}>
      {MAX_APPLICANT_OPTIONS.map((option) => {
        const active = value === option.value
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition-colors ${
              active ? "border-brand-ink bg-brand-soft text-brand-ink ring-1 ring-brand-ink" : "border-border bg-card text-foreground hover:border-brand/50"
            }`}
          >
            {option.label}
            {showPro && option.pro ? (
              <span className="rounded-md bg-brand-orange px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-orange-foreground">Pro</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
