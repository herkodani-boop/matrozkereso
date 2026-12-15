"use client"

import { useMemo } from "react"
import { Autocomplete } from "@base-ui/react/autocomplete"
import { inputClassName } from "@/components/ui/input"
import { suggestPlaces } from "@/lib/places"
import { cn } from "@/lib/utils"

// Helyszín / kikötő: szabadon kitölthető, gépelés közben a helylista településeit és gyakori kikötőit ajánlja
// („füre” → Balatonfüred, Balatonfüred, BYC). A beírt szöveg bármi lehet; a települést a szerver a mentéskor
// ismeri fel (place_key), nem ez a mező.
export function PlaceInput({
  id,
  value,
  onValueChange,
  placeholder,
  invalid,
  required,
  maxLength,
  className,
}: {
  id: string
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  invalid?: boolean
  required?: boolean
  maxLength?: number
  className?: string
}) {
  const suggestions = useMemo(() => suggestPlaces(value), [value])

  return (
    <Autocomplete.Root items={suggestions} filteredItems={suggestions} value={value} onValueChange={(next) => onValueChange(next)}>
      <Autocomplete.Input
        id={id}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
        aria-invalid={invalid}
        autoComplete="off"
        className={cn(inputClassName, "h-11", className)}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={6} align="start" className="z-[100] w-[var(--anchor-width)]">
          <Autocomplete.Popup className="max-h-[min(var(--available-height),18rem)] overflow-y-auto rounded-xl border border-border bg-popover py-1 text-popover-foreground shadow-lg outline-none data-[empty]:hidden">
            <p className="px-3 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">Települések és kikötők</p>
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
