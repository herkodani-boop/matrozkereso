"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useAuth } from "@/components/auth-provider"
import { supabase } from "@/lib/supabase"
import { CREW_ROLES } from "@/lib/crew-roles"
import { listingPath } from "@/lib/listing"
import { loadOpenListings, type OpenListing } from "@/lib/open-listings"
import type { Level } from "@/lib/profile-completion"
import { BoatPlaceholder } from "@/components/boat-placeholder"
import { LoadingFrame } from "@/components/loading-frame"
import { ListingCardSkeleton } from "@/components/loading-shapes"

export { formatListingDate } from "@/lib/open-listings"

const LISTINGS_SHOWN = 3

function capitalizeFirst(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

// A szűrőben a leggyakoribb szerepek; a többi a Szabad helyek oldalon érhető el.
const FILTER_ROLES = CREW_ROLES.filter((item) => ["kormanyos", "main-trim", "mast", "fordeck"].includes(item.value))

// Más hajók friss hirdetései. Kihagyjuk a saját, a már megpályázott és a csapataink hajóinak hirdetéseit.
// level: a matróz szintje, ehhez illő helyek jönnek (lib/open-listings); withRoleFilter: "Mit vállalnál?" szűrő;
// initialListings: a szerver által vendégként betöltött lista, hogy az oldal JavaScript nélkül is mutassa.
export function OpenListings({
  title,
  subtitle,
  level = null,
  withRoleFilter = false,
  initialListings,
}: {
  title: string
  subtitle: string
  level?: Level | null
  withRoleFilter?: boolean
  initialListings?: OpenListing[]
}) {
  const { status: authStatus, user } = useAuth()
  const userId = user?.id ?? null
  const [listings, setListings] = useState<OpenListing[]>(initialListings ?? [])
  // Amíg az első lista nem érkezett meg, a blokk címe már látszik, a kártyák helyén váz van: így nem pattan be a lap alján.
  const [loaded, setLoaded] = useState(initialListings !== undefined)
  const [role, setRole] = useState<string | null>(null)

  useEffect(() => {
    if (authStatus === "loading") return
    let active = true

    const load = async () => {
      const next = await loadOpenListings(supabase, { userId, level })
      if (!active) return
      if (next) setListings(next)
      setLoaded(true)
    }

    void load()
    return () => {
      active = false
    }
  }, [authStatus, userId, level])

  // Szerep nélküli és segítő legénységet kereső hirdetés minden szerepre illik.
  const filtered = role
    ? listings.filter((listing) => listing.roleKeys.length === 0 || listing.roleKeys.includes(role) || listing.roleKeys.includes("mancsaft"))
    : listings
  const shown = filtered.slice(0, LISTINGS_SHOWN)
  if (loaded && listings.length === 0) return null

  return (
    <section aria-labelledby="open-listings" className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="open-listings" className="text-xl font-bold tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <Link href={level === "kezdo" ? "/bongeszes?level=kezdo" : "/bongeszes"} className="text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">
          Összes szabad hely
        </Link>
      </div>
      {withRoleFilter ? (
        <div role="group" aria-label="Mit vállalnál?" className="flex flex-wrap gap-2">
          {[{ key: null as string | null, label: "Bármit" }, ...FILTER_ROLES.map((item) => ({ key: item.value as string | null, label: item.shortLabel }))].map((item) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={role === item.key}
              onClick={() => setRole(item.key)}
              className={`h-10 rounded-full border px-4 text-sm font-medium transition-colors ${
                role === item.key ? "border-brand bg-brand text-white" : "border-border bg-card text-foreground hover:border-brand/40"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {!loaded ? (
        <LoadingFrame label="Szabad helyek betöltése…" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ListingCardSkeleton />
          <ListingCardSkeleton />
          <ListingCardSkeleton />
        </LoadingFrame>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">Erre a szerepre most nincs szabad hely.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((listing) => (
            <li key={listing.id}>
              <Link
                href={listingPath(listing)}
                prefetch={false}
                className="group block h-full overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-brand/40"
              >
                <span className="relative block h-[140px] bg-brand-soft">
                  {listing.imageUrl ? (
                    <Image
                      src={listing.imageUrl}
                      alt={`A ${listing.boatName} vitorlás`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <BoatPlaceholder />
                  )}
                </span>
                <span className="block px-4 pb-4 pt-3.5">
                  <span className="block text-[13px] text-muted-foreground">{[listing.boatName, listing.boatType].filter(Boolean).join(" · ")}</span>
                  <span className="mt-1 block font-semibold">{listing.title}</span>
                  <span className="mt-1.5 block text-sm text-muted-foreground">
                    {capitalizeFirst([listing.dateText, listing.location, listing.crewNeeded ? `${listing.crewNeeded} hely` : null].filter(Boolean).join(" · "))}
                  </span>
                  <span className="mt-2.5 flex flex-wrap gap-1.5">
                    {listing.beginner ? <span className="rounded-md bg-success-soft px-2 py-0.5 text-[13px] font-semibold text-success-ink">Kezdőbarát</span> : null}
                    {(listing.roles.length > 0 ? listing.roles : ["Bárki jöhet"]).map((label) => (
                      <span key={label} className="rounded-md bg-brand-soft px-2 py-0.5 text-[13px] text-brand-ink">{label}</span>
                    ))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
