import type { ReactNode } from "react"
import Link from "next/link"
import { CalendarDays, ChevronRight, MapPin, Users } from "lucide-react"
import { crewRoleHelp, crewRoleLabel } from "@/lib/crew-roles"
import { capitalizeFirst, mapUrl } from "@/lib/event-format"
import { crewWanted, formatListingDays } from "@/lib/listing"
import type { ListingSummary, PublicListing } from "@/lib/listing-data"
import type { Level } from "@/lib/mock-data"

// A hirdetés oldalának építőelemei; a lezárt hirdetés, a levélből nyíló oldal és a visszajelzés is ezekből áll.

const row = "flex min-h-12 items-center gap-3 border-b border-border/70 py-2 text-base last:border-b-0 lg:min-h-[54px] lg:text-[17px]"
const icon = "h-5 w-5 shrink-0 text-brand-ink"

export function ListingFacts({ listing }: { listing: Pick<PublicListing, "commitment" | "startDate" | "endDate" | "dateText" | "location" | "crewNeeded"> }) {
  const days = capitalizeFirst(formatListingDays(listing))
  return (
    <ul>
      {days ? (
        <li className={`${row} font-semibold`}>
          <CalendarDays className={icon} aria-hidden="true" />
          {days}
        </li>
      ) : null}
      {listing.location ? (
        <li className={row}>
          <MapPin className={icon} aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">{listing.location}</span>
          <a href={mapUrl(listing.location)} target="_blank" rel="noopener noreferrer" className="-my-2 inline-flex h-11 shrink-0 items-center text-[15px] font-semibold text-brand-ink underline underline-offset-4">
            Térkép
          </a>
        </li>
      ) : null}
      {listing.crewNeeded ? (
        <li className={row}>
          <Users className={icon} aria-hidden="true" />
          {crewWanted(listing.crewNeeded, "visitor")}
        </li>
      ) : null}
    </ul>
  )
}

const levelLabels: Record<Level, string> = { kezdo: "Kezdőbarát", halado: "Haladó", profi: "Profi / Versenyző" }

export function LevelChip({ level }: { level: Level }) {
  return (
    <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold ${level === "kezdo" ? "bg-success-soft text-success-ink" : "bg-brand-soft text-brand-ink"}`}>
      {levelLabels[level]}
    </span>
  )
}

// Gépen több poszt két oszlopban, hogy a széles kártyán ne maradjon üresen a jobb fele.
export function WantedRoles({ roles, level }: { roles: string[]; level: Level }) {
  return (
    <ul className={`flex flex-col gap-2.5 ${roles.length > 1 ? "lg:grid lg:grid-cols-2 lg:gap-x-8 lg:gap-y-4" : ""}`}>
      {roles.map((role) => {
        const help = crewRoleHelp(role, level === "kezdo")
        return (
          <li key={role} className="text-[15px] leading-snug">
            <span className="block text-base font-semibold first-letter:uppercase">{crewRoleLabel(role)}</span>
            {help ? <span className="block text-foreground/80">{help}</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

export function Steps({ captainName }: { captainName: string }) {
  const steps = ["Írsz pár szót magadról.", `${captainName} dönt, és erről levelet kapsz.`, "Ha felvesz, egyeztetitek a részleteket."]
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[17px] font-semibold">Mi történik, ha jelentkezel?</h2>
      <ol className="flex flex-col gap-2">
        {steps.map((step, index) => (
          <li key={step} className="flex items-center gap-3 text-[15px] leading-snug text-foreground/90">
            <span aria-hidden="true" className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-ink">{index + 1}</span>
            {step}
          </li>
        ))}
      </ol>
    </section>
  )
}

// "Június 5–6. · Pogácsa · 3 fő"
export function summaryLine(listing: ListingSummary) {
  return [capitalizeFirst(formatListingDays(listing, true)), listing.boatName, listing.crewNeeded ? `${listing.crewNeeded} fő` : null].filter(Boolean).join(" · ")
}

// Más hajók nyitott hirdetései egy kártyán. Ha nincs mit ajánlani, nem jelenik meg.
export function OtherListings({ title, listings }: { title: ReactNode; listings: ListingSummary[] }) {
  if (listings.length === 0) return null
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      <ul className="overflow-hidden rounded-2xl border border-border bg-card">
        {listings.map((listing) => (
          <li key={listing.id} className="border-b border-border/70 last:border-b-0">
            <Link href={listing.path} prefetch={false} className="flex min-h-[72px] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/60">
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold leading-snug">{listing.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{summaryLine(listing)}</span>
              </span>
              {listing.beginner ? <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-0.5 text-[13px] font-semibold text-success-ink">Kezdőbarát</span> : null}
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
