import { Sailboat } from "lucide-react"

// Hajókép nélkül: semleges helykitöltő, ami kitölti a képnek szánt, `relative` dobozt.
export function BoatPlaceholder() {
  return (
    <span className="absolute inset-0 flex items-center justify-center bg-brand-soft" aria-hidden="true">
      <Sailboat className="h-2/5 max-h-14 w-auto text-brand-ink/35" strokeWidth={1.5} />
    </span>
  )
}
