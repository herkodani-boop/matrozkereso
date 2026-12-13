import Link from "next/link"
import { Sailboat } from "lucide-react"

// A hajófelvétel ablaka a kapitányi pulton, a matróznak szóló magyarázattal (use-deep-links: ?hajo=uj).
export const NEW_BOAT_HREF = "/kapitany-dashboard?hajo=uj"

// A hajó nélküli fiók belépési pontja a kapitányi oldalhoz: aki matrózként regisztrált, vagy rossz gombot választott,
// innen veheti fel a hajóját. A szerep a hajót követi (role-follows-boat-migration.sql).
export function OwnBoatCard() {
  return (
    <section aria-labelledby="own-boat" className="flex flex-col gap-3.5 rounded-2xl border border-brand-line bg-brand-soft p-5 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex flex-1 items-start gap-3.5 sm:items-center">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-brand-ink">
          <Sailboat className="h-[22px] w-[22px]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="own-boat" className="text-[17px] font-bold text-foreground sm:text-base">Van saját hajód?</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Vedd fel, és kapitányként szabad helyet hirdethetsz, csapatot szervezhetsz. Más hajókra ugyanúgy jelentkezhetsz.
          </p>
        </div>
      </div>
      <Link
        href={NEW_BOAT_HREF}
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-brand-ink"
      >
        Hajó felvétele
      </Link>
    </section>
  )
}
