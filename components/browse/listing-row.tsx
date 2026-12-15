import { useEffect, useRef } from "react"
import Image from "next/image"
import Link from "next/link"
import { BoatPlaceholder } from "@/components/boat-placeholder"
import type { ListingRow } from "@/lib/browse-listings"
import { CREW_ROLES, crewRoleLabel, normalizeCrewRole } from "@/lib/crew-roles"
import { formatListingDays, listingPath } from "@/lib/listing"
import type { Level } from "@/lib/mock-data"
import { capitalizeFirst } from "@/lib/event-format"

// Egy hirdetés a Szabad helyek listájában: kis kép, esemény, mikor és hol, hajó és típus, létszám és posztok, szint.
// Az egész sor egy link a hirdetésre. preview: a hirdetésfeladás előnézete, ott a sor nem link, és nincs jelölés.

const LEVEL_LABELS: Record<Level, string> = { kezdo: "Kezdőbarát", halado: "Haladó", profi: "Profi" }

const LEVEL_CLASSES: Record<Level, string> = {
  kezdo: "bg-success-soft text-success-ink",
  halado: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200",
  profi: "bg-brand-soft text-brand-ink",
}

// A belépett matróz szintjéhez nem illő hirdetés (levelFit === false) címkéje: kinek szól, halványan.
function levelBadge(listing: Pick<ListingRow, "level" | "levelFit">) {
  if (listing.levelFit === false) return { label: listing.level === "profi" ? "Profiknak" : "Haladóknak", className: "bg-secondary text-muted-foreground" }
  return { label: LEVEL_LABELS[listing.level], className: LEVEL_CLASSES[listing.level] }
}

export type RowMark = "own" | "accepted" | "pending" | "rejected" | "full"

const MARKS: Record<RowMark, { label: string; className: string }> = {
  own: { label: "Saját hirdetés", className: "bg-brand-soft text-brand-ink" },
  accepted: { label: "Elfogadtak", className: "bg-emerald-600 text-white dark:bg-emerald-700" },
  pending: { label: "Jelentkeztél", className: "bg-success-soft text-success-ink" },
  rejected: { label: "Most nem jött össze", className: "bg-secondary text-muted-foreground" },
  full: { label: "Betelt", className: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-200" },
}

// Egy jelölés látszik, ebben a sorrendben: Saját hirdetés, Elfogadtak, Jelentkeztél, Most nem jött össze, Betelt.
export function listingMark(listing: Pick<ListingRow, "isOwnListing" | "applicationStatus" | "maxApplicants" | "activeApplicationCount">): RowMark | null {
  if (listing.isOwnListing) return "own"
  if (listing.applicationStatus === "accepted") return "accepted"
  if (listing.applicationStatus === "pending") return "pending"
  if (listing.applicationStatus === "rejected") return "rejected"
  if (listing.maxApplicants !== null && listing.activeApplicationCount >= listing.maxApplicants) return "full"
  return null
}

// A sorban a posztok rövid neve: „Segítő legénység” helyett „Segítő”; egyedi poszt a kapitány szövegével.
function roleShortName(role: string) {
  const key = normalizeCrewRole(role)
  if (key === "mancsaft") return "Segítő"
  if (key === "taktikus") return "Taktikus"
  return CREW_ROLES.find((item) => item.value === key)?.shortLabel ?? key ?? role
}

// „2 fő · Segítő, Orrban +4”; ha minden poszt kell, „Minden poszt”.
export function crewSummary(roles: string[], crewNeeded: number | null) {
  const names = roles.map(roleShortName)
  const knownKeys = new Set(roles.map((role) => normalizeCrewRole(role)))
  const everything = CREW_ROLES.filter((role) => role.value !== "mancsaft").every((role) => knownKeys.has(role.value))
  const posts = everything ? "Minden poszt" : names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", ")
  return [crewNeeded ? `${crewNeeded} fő` : null, posts].filter(Boolean).join(" · ")
}

// Képernyőolvasónak: „Balatoni Évadnyitó, május 8., szombat, Balatonfüred. Szellő, Bavaria Cruiser 34. 2 fő: segítő
// legénység, orrban. Kezdőbarát. Jelentkeztél.”
export function listingSpokenLabel(listing: ListingRow, mark: RowMark | null) {
  const days = formatListingDays({ commitment: listing.commitment, startDate: listing.startDate, endDate: listing.endDate, dateText: listing.date })
  const first = [listing.event, days, listing.location].filter(Boolean).join(", ")
  const boat = [listing.boatName, listing.boatType].filter(Boolean).join(", ")
  const posts = listing.roles.map((role) => crewRoleLabel(role).toLocaleLowerCase("hu-HU")).join(", ")
  // Létszám nélkül a posztok mondatot kezdenek: „Árbocnál.”
  const crew = listing.crewNeeded ? `${listing.crewNeeded} fő: ${posts}` : capitalizeFirst(posts)
  return [first, boat, crew, levelBadge(listing).label, mark ? MARKS[mark].label : null]
    .filter(Boolean)
    .map((part) => `${part}.`)
    .join(" ")
}

function RowBody({ listing, mark, posted }: { listing: ListingRow; mark: RowMark | null; posted?: string | null }) {
  const badge = levelBadge(listing)
  const whenWhere = [listing.date, listing.location].filter(Boolean).join(" · ")
  return (
    <>
      <span className="relative block size-[60px] shrink-0 overflow-hidden rounded-xl bg-brand-soft min-[380px]:size-[72px] lg:size-24">
        {listing.image ? (
          <Image
            src={listing.image}
            alt=""
            fill
            loading="eager"
            sizes="(min-width: 1024px) 96px, 72px"
            className="object-cover"
            style={{ objectPosition: `${listing.imageFocusX}% ${listing.imageFocusY}%` }}
          />
        ) : (
          <BoatPlaceholder />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-start gap-2">
          <span className="line-clamp-2 flex-1 text-base font-semibold leading-snug text-card-foreground [overflow-wrap:anywhere]">{listing.event}</span>
          {mark ? (
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${MARKS[mark].className}`}>{MARKS[mark].label}</span>
          ) : null}
        </span>
        {whenWhere ? <span className="truncate text-sm text-muted-foreground">{whenWhere}</span> : null}
        <span className="truncate text-sm text-card-foreground">
          <span className="font-semibold">{listing.boatName}</span>
          {listing.boatType ? ` · ${listing.boatType}` : ""}
          {listing.harbor ? <span className="hidden lg:inline"> · {listing.harbor}</span> : null}
        </span>
        <span className="mt-1 flex flex-wrap gap-1.5">
          {posted ? <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[13px] text-brand-ink">{posted}</span> : null}
          <span className="rounded-md bg-secondary px-2 py-0.5 text-[13px] text-secondary-foreground">{crewSummary(listing.roles, listing.crewNeeded)}</span>
          <span className={`rounded-md px-2 py-0.5 text-[13px] font-semibold ${badge.className}`}>{badge.label}</span>
        </span>
      </span>
    </>
  )
}

// onOpen: a Szabad helyek listája jegyzi meg vele, hogy innen nyílt a hirdetés, így annak oldaláról ugyanide lehet
// visszalépni. inList: a Szabad helyek csoportjában telefonon a sorok egy közös kártyában, vonallal elválasztva állnak,
// gépen külön kártyák. posted: a feladás ideje („Ma”, „Tegnap”) a „Legújabb” rendezésnél.
// highlighted: a hirdetésről visszalépve ez a sor 2 mp-ig 2 px-es keretet kap, és rá kerül a fókusz.
export function BrowseListingRow({ listing, onOpen, preview = false, inList = false, posted = null, highlighted = false }: { listing: ListingRow; onOpen?: (path: string) => void; preview?: boolean; inList?: boolean; posted?: string | null; highlighted?: boolean }) {
  const linkRef = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    const link = linkRef.current
    if (!highlighted || !link) return
    // A görgetést a böngésző állítja vissza; csak ha a sor így sem látszik, hozzuk középre.
    link.focus({ preventScroll: true })
    const rect = link.getBoundingClientRect()
    if (rect.bottom < 0 || rect.top > window.innerHeight) link.scrollIntoView({ block: "center" })
  }, [highlighted])
  const frame = "flex gap-3 rounded-2xl p-3"
  if (preview) {
    return (
      <article className={`${frame} border border-border bg-card`}>
        <RowBody listing={listing} mark={null} />
      </article>
    )
  }
  const mark = listingMark(listing)
  const path = listingPath({ id: listing.id, title: listing.event })
  return (
    <article
      className={`transition-colors ${inList ? "lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:hover:border-brand/40" : "rounded-2xl border border-border bg-card hover:border-brand/40"} ${mark === "rejected" ? "opacity-75" : ""}`}
    >
      <Link
        ref={linkRef}
        href={path}
        prefetch={false}
        onClick={onOpen ? () => onOpen(path) : undefined}
        aria-label={listingSpokenLabel(listing, mark)}
        className={`${frame} outline-none focus-visible:outline-2 focus-visible:outline-brand-ink ${inList ? "-outline-offset-2 lg:outline-offset-2" : "focus-visible:outline-offset-2"} ${highlighted ? "inset-ring-2 inset-ring-brand-ink" : ""}`}
      >
        <RowBody listing={listing} mark={mark} posted={posted} />
      </Link>
    </article>
  )
}
