"use client"

import { useEffect, useMemo, useState } from "react"
import { Autocomplete } from "@base-ui/react/autocomplete"
import { inputClassName } from "@/components/ui/input"
import { suggestBoatClasses } from "@/lib/boat-classes"
import { cn } from "@/lib/utils"

// A versenynaptár hajóosztályai oldalbetöltésenként egyszer jönnek le (az első kattintáskor a mezőbe). Ha nem sikerül,
// a mező javaslat nélkül működik, és a következő alkalommal újra próbáljuk.
let classesRequest: Promise<string[]> | null = null
function loadBoatClasses() {
  classesRequest ??= fetch("/api/boat-classes")
    .then(async (response) => {
      const data = response.ok ? ((await response.json()) as { classes?: unknown }) : null
      if (!Array.isArray(data?.classes)) throw new Error(`HTTP ${response.status}`)
      return data.classes.filter((item): item is string => typeof item === "string")
    })
    .catch(() => {
      classesRequest = null
      return []
    })
  return classesRequest
}

// Hajó típusa / hajóosztály: szabadon kitölthető, gépelés közben a versenynaptár hajóosztályait ajánlja fel
// („7” → „70-es cirkáló”). Így ugyanazt az osztálynevet írják be a kapitányok, amelyet a versenykiírások használnak.
export function BoatTypeInput({
  id,
  value,
  onValueChange,
  placeholder,
  invalid,
  required,
  className,
}: {
  id: string
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  invalid?: boolean
  required?: boolean
  className?: string
}) {
  const [classes, setClasses] = useState<readonly string[]>([])
  const suggestions = useMemo(() => suggestBoatClasses(classes, value), [classes, value])

  // Már az űrlap megnyitásakor letöltjük, hogy az első leütésre legyen javaslat; ha nem sikerült, a mezőbe kattintva
  // újra próbáljuk.
  useEffect(() => {
    let active = true
    void loadBoatClasses().then((loaded) => {
      if (active && loaded.length > 0) setClasses(loaded)
    })
    return () => {
      active = false
    }
  }, [])
  function retryLoading() {
    if (classes.length > 0) return
    void loadBoatClasses().then((loaded) => {
      if (loaded.length > 0) setClasses(loaded)
    })
  }

  return (
    <Autocomplete.Root items={classes} filteredItems={suggestions} value={value} onValueChange={(next) => onValueChange(next)}>
      <Autocomplete.Input
        id={id}
        placeholder={placeholder}
        required={required}
        aria-invalid={invalid}
        onFocus={retryLoading}
        className={cn(inputClassName, "h-11", className)}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={6} align="start" className="z-[100] w-[var(--anchor-width)]">
          <Autocomplete.Popup className="max-h-[min(var(--available-height),18rem)] overflow-y-auto rounded-xl border border-border bg-popover py-1 text-popover-foreground shadow-lg outline-none data-[empty]:hidden">
            <p className="px-3 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">Hajóosztályok a versenynaptárból</p>
            <Autocomplete.List>
              {(item: string) => (
                <Autocomplete.Item
                  key={item}
                  value={item}
                  className="flex min-h-11 cursor-pointer select-none items-center px-3 text-sm outline-none data-[highlighted]:bg-secondary"
                >
                  {item}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
