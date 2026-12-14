"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { Flag, CalendarDays, MapPin, Users, Award, Sailboat, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { noteOpenedFromBrowse, recallBrowseResults, rememberBrowseResults } from "@/components/listing/browse-memory"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import { type Commitment, type Level } from "@/lib/mock-data"
import { ALL, browseResultsKey, loadBrowsePage, readBrowseFilters, type BrowseResults, type ListingRow, type SortMode } from "@/lib/browse-listings"
import { CREW_ROLES, crewRoleLabel } from "@/lib/crew-roles"
import { listingPath } from "@/lib/listing"
import { BoatPlaceholder } from "@/components/boat-placeholder"

export type { ListingRow } from "@/lib/browse-listings"

// Poszt-kulcs (lib/crew-roles) vagy a kapitány által beírt egyedi poszt.
type ListingPost = string

const commitmentLabels: Record<Commitment, string> = {
  "egy-verseny": "Egy alkalomra",
  szezon: "Egész szezonra",
}

const levelLabels: Record<Level, string> = {
  kezdo: "Kezdőbarát",
  halado: "Haladó",
  profi: "Profi / Versenyző",
}

const levelBadgeClasses: Record<Level, string> = {
  kezdo: "bg-emerald-100 text-emerald-800 dark:bg-success-soft dark:text-success-ink",
  halado: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200",
  profi: "bg-brand-soft text-brand-ink",
}

const applicationBadges = {
  pending: { label: "Már jelentkeztem", className: "bg-emerald-100 text-emerald-800 dark:bg-success-soft dark:text-success-ink" },
  accepted: { label: "Elfogadtak", className: "bg-emerald-600 text-white dark:bg-emerald-700" },
  rejected: { label: "Most nem jött össze", className: "bg-secondary text-muted-foreground" },
}

function ApplicationBadge({ status }: { status: NonNullable<ListingRow["applicationStatus"]> }) {
  const badge = applicationBadges[status]
  return <Badge className={`border-0 ${badge.className}`}>{badge.label}</Badge>
}

const commitmentFilterLabels: Record<string, string> = {
  [ALL]: "Összes",
  "egy-verseny": commitmentLabels["egy-verseny"],
  szezon: commitmentLabels.szezon,
}

const sortLabels: Record<SortMode, string> = {
  soon: "Legközelebbi esemény",
  newest: "Legújabb hirdetés",
}

// initial: a szerver által betöltött első lap a vendég szemével (key: browseResultsKey). Így az oldal JavaScript nélkül
// is mutatja a hirdetéseket, és betöltéskor nincs töltő-váz.
export function BrowseBoats({ initial }: { initial?: { key: string; results: BrowseResults } }) {
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const [initialFilters] = useState(() => readBrowseFilters(searchParams))
  const [commitment, setCommitmentState] = useState<string>(initialFilters.commitment)
  const [posts, setPostsState] = useState<ListingPost[]>(initialFilters.posts)
  const [level, setLevelState] = useState<string>(initialFilters.level)
  const [sort, setSortState] = useState<SortMode>(initialFilters.sort)
  const sortRef = useRef<SortMode>(sort)
  const [searchInput, setSearchInput] = useState<string>(initialFilters.search)
  const [search, setSearch] = useState<string>(initialFilters.search)

  function setCommitment(v: string) {
    setCommitmentState(v)
    updateUrl({ commitment: v, posts, level, q: search })
  }

  function togglePost(v: ListingPost) {
    const nextPosts = posts.includes(v)
      ? posts.filter((item) => item !== v)
      : [...posts, v]

    setPostsState(nextPosts)
    updateUrl({ commitment, posts: nextPosts, level, q: search })
  }

  function setLevel(v: string) {
    setLevelState(v)
    updateUrl({ commitment, posts, level: v, q: search })
  }

  function setSort(v: SortMode) {
    sortRef.current = v
    setSortState(v)
    updateUrl({ commitment, posts, level, q: search })
  }

  function updateUrl(filters: { commitment: string; posts: ListingPost[]; level: string; q: string }) {
    const params = new URLSearchParams()
    if (filters.commitment !== ALL) params.set("commitment", filters.commitment)
    if (filters.posts.length > 0) params.set("post", filters.posts.join(","))
    if (filters.level !== ALL) params.set("level", filters.level)
    if (filters.q.trim()) params.set("q", filters.q.trim())
    if (sortRef.current !== "soon") params.set("sort", sortRef.current)

    const qs = params.toString()
    // Csak a címsor változik: a szerver az első lapot rajzolja, a szűrés eredményét a böngésző tölti be, így nem kell
    // minden szűrőváltásnál újra lekérni az oldalt.
    window.history.replaceState(window.history.state, "", qs ? `${pathname}?${qs}` : pathname)
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSearch(searchInput)
      updateUrl({ commitment, posts, level, q: searchInput })
    }, 300)

    return () => window.clearTimeout(timeoutId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  const { status: authStatus, user } = useAuth()
  const userId = user?.id ?? null
  // Egy hirdetés oldaláról visszalépve a korábbi találatok rögtön megjelennek, így a görgetés is a helyén marad.
  const filters = { commitment, posts, level, search, sort }
  const resultsKey = browseResultsKey(userId, filters)
  const [recalled] = useState(() => recallBrowseResults<BrowseResults>(resultsKey) ?? (initial?.key === resultsKey ? initial.results : null))
  const recalledKey = useRef(recalled ? resultsKey : null)
  // Bejelentkezés után ugyanazok a hirdetések jönnek a saját jelöléseikkel: addig a régiek maradnak, töltő-váz nélkül.
  const shownFilters = useRef(recalled ? browseResultsKey(null, filters) : null)
  const [listingsData, setListingsData] = useState<ListingRow[]>(recalled?.listings ?? [])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadingAds, setLoadingAds] = useState(recalled === null)
  const [hasMore, setHasMore] = useState(recalled?.hasMore ?? true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [totalCount, setTotalCount] = useState<number | null>(recalled?.totalCount ?? null)
  const [nextPage, setNextPage] = useState(recalled?.nextPage ?? 0)

  const loadAdsPage = useCallback(
    async (pageIndex: number, options: { append: boolean; quiet?: boolean }) => {
      if (options.append) {
        setLoadingMore(true)
      } else if (!options.quiet) {
        setLoadingAds(true)
      }
      setLoadError(null)

      const current = { commitment, posts, level, search, sort }
      const page = await loadBrowsePage(supabase, current, pageIndex, userId)
      if (!page.ok) {
        setLoadError(page.message)
        setLoadingAds(false)
        setLoadingMore(false)
        return
      }

      setListingsData((prev) => (options.append ? [...prev, ...page.listings] : page.listings))
      setTotalCount(page.totalCount)
      setHasMore(page.hasMore)
      setNextPage(pageIndex + 1)
      setLoadingAds(false)
      setLoadingMore(false)
      shownFilters.current = browseResultsKey(null, current)
    },
    [userId, commitment, posts, level, search, sort],
  )

  useEffect(() => {
    if (authStatus === "loading") return
    if (recalledKey.current === resultsKey) return
    recalledKey.current = null
    const quiet = shownFilters.current === browseResultsKey(null, { commitment, posts, level, search, sort })
    if (!quiet) {
      setNextPage(0)
      setHasMore(true)
    }
    void loadAdsPage(0, { append: false, quiet })
    // A resultsKey ugyanazokból áll, mint a loadAdsPage függőségei.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAdsPage, authStatus])

  useEffect(() => {
    if (!loadingAds && !loadingMore && !loadError) rememberBrowseResults(resultsKey, { listings: listingsData, totalCount, hasMore, nextPage } satisfies BrowseResults)
    // Csak kész találatot jegyzünk meg.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingsData, totalCount, hasMore, nextPage, loadingAds, loadingMore, loadError])

  const filterTriggerClass = "h-8 w-full sm:w-56"
  // A rendezés nem szűr: üres találatnál csak akkor kérjük a szűrők lazítását, ha valóban van beállított szűrő.
  const filtersActive = commitment !== ALL || posts.length > 0 || level !== ALL || search.trim() !== ""

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Szabad helyek a fedélzeten
        </h1>
        <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
          Nézd meg, hol keresnek legénységet, szűrj posztra és tapasztalatra, és jelentkezz egy rövid üzenettel.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <FilterField label="Keresés">
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Hajónév, esemény vagy helyszín..."
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-56"
            aria-label="Keresés hajónév, esemény vagy helyszín alapján"
          />
        </FilterField>

        <FilterField label="Mire szól?">
          <Select value={commitment} onValueChange={(v) => setCommitment(v as string)}>
            <SelectTrigger className={filterTriggerClass}>
              <SelectValue>{(v: string) => commitmentFilterLabels[v] ?? "Összes"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Összes</SelectItem>
              <SelectItem value="egy-verseny">{commitmentLabels["egy-verseny"]}</SelectItem>
              <SelectItem value="szezon">{commitmentLabels.szezon}</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label="Tapasztalat">
          <label className="flex h-8 cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={level === "kezdo"}
              onChange={(event) => setLevel(event.target.checked ? "kezdo" : ALL)}
              className="h-4 w-4 rounded border-border accent-accent"
            />
            Csak kezdőbarát
          </label>
        </FilterField>

        <FilterField label="Rendezés">
          <Select value={sort} onValueChange={(v) => setSort(v as SortMode)}>
            <SelectTrigger className={filterTriggerClass}>
              <SelectValue>{(v: string) => sortLabels[v as SortMode] ?? sortLabels.soon}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="soon">{sortLabels.soon}</SelectItem>
              <SelectItem value="newest">{sortLabels.newest}</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>

        <p className="text-sm text-muted-foreground sm:ml-auto sm:pb-2.5">
          {loadingAds
            ? "…"
            : totalCount !== null && totalCount > listingsData.length
              ? `${totalCount} szabad hely (${listingsData.length} betöltve)`
              : `${listingsData.length} szabad hely`}
        </p>

        <div className="flex flex-col gap-2 sm:basis-full">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Mit vállalnál?</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Mit vállalnál?">
            {CREW_ROLES.map((role) => {
              const selected = posts.includes(role.value)
              return (
                <button
                  key={role.value}
                  type="button"
                  onClick={() => togglePost(role.value)}
                  aria-pressed={selected}
                  title={role.term}
                  className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                    selected
                      ? "border-brand bg-brand text-white"
                      : "border-border bg-background text-foreground hover:border-brand/50"
                  }`}
                >
                  {role.shortLabel}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {loadError ? (
        <div className="mt-6 rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {loadError}
        </div>
      ) : null}

      {loadingAds ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-border bg-card">
              <Skeleton className="aspect-[3/1] w-full rounded-none" />
              <div className="flex flex-col gap-3 p-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="mt-2 h-10 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : listingsData.length > 0 ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {listingsData.map((listing) => (
            <BoatCard key={listing.id} listing={listing} onOpen={noteOpenedFromBrowse} />
          ))}
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <Sailboat className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
          {filtersActive ? (
            <>
              <p className="mt-4 font-medium text-foreground">Nincs a szűrőknek megfelelő szabad hely</p>
              <p className="mt-1 text-sm text-muted-foreground">Próbálj lazítani a szűrési feltételeken.</p>
            </>
          ) : (
            <>
              <p className="mt-4 font-medium text-foreground">Most épp nincs meghirdetett szabad hely</p>
              <p className="mt-1 text-sm text-muted-foreground">Amint egy kapitány szabad helyet hirdet, itt megtalálod.</p>
            </>
          )}
        </div>
      )}

      {!loadingAds && hasMore ? (
        <div className="mt-8 flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={loadingMore}
            onClick={() => void loadAdsPage(nextPage, { append: true })}
          >
            {loadingMore ? "Betöltés..." : "További hirdetések betöltése"}
          </Button>
        </div>
      ) : null}

    </section>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="whitespace-nowrap text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

// Egy hirdetés a listában; a feladáskor az előnézet is ez. onOpen: a Szabad helyek listája jegyzi meg vele, hogy innen
// nyílt a hirdetés, így annak oldaláról ugyanide lehet visszalépni.
export function BoatCard({ listing, onOpen }: { listing: ListingRow; onOpen?: (path: string) => void }) {
  const isFull = listing.maxApplicants !== null && listing.activeApplicationCount >= listing.maxApplicants
  const path = listingPath({ id: listing.id, title: listing.event })
  const open = onOpen ? () => onOpen(path) : undefined

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg">
      <div className="relative h-44 w-full shrink-0 overflow-hidden bg-brand-soft">
        {listing.image ? (
          <Image
            src={listing.image}
            alt={`${listing.boatName} vitorlás hajó`}
            fill
            loading="eager"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            style={{ objectPosition: `${listing.imageFocusX}% ${listing.imageFocusY}%` }}
          />
        ) : <BoatPlaceholder />}
        <div
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
          aria-hidden="true"
        />

        <div className="absolute left-3 top-3">
          <Badge
            className={
              listing.commitment === "szezon"
                ? "border-0 bg-brand-teal-strong text-white shadow-sm"
                : "border-0 bg-brand text-white shadow-sm"
            }
          >
            {commitmentLabels[listing.commitment]}
          </Badge>
        </div>

        {isFull ? (
          <Badge className="absolute right-3 top-3 border-0 bg-red-600 text-white shadow-sm">
            Betelt
          </Badge>
        ) : null}

        <span className="absolute inset-x-3 bottom-2 truncate text-base font-semibold text-white [text-shadow:0_1px_4px_rgb(0_0_0_/_0.55)]">
          {listing.boatName}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1 text-sm">
          <span
            className="flex items-center gap-1.5 font-medium text-card-foreground"
            aria-label={`Esemény: ${listing.event}`}
          >
            <Flag className="h-3.5 w-3.5 shrink-0 text-brand-ink" aria-hidden="true" />
            <span className="truncate" aria-hidden="true">
              {listing.event}
            </span>
          </span>
          <span
            className="flex min-w-0 items-center gap-1.5 text-muted-foreground"
            aria-label={`Dátum: ${listing.date}`}
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-brand-ink" aria-hidden="true" />
            <span className="shrink-0" aria-hidden="true">
              {listing.date}
            </span>
          </span>
          {listing.location ? (
            <span
              className="flex min-w-0 items-center gap-1.5 text-muted-foreground"
              aria-label={`Helyszín: ${listing.location}`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-ink" aria-hidden="true" />
              <span className="truncate" aria-hidden="true">
                {listing.location}
              </span>
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge
            className="max-w-full gap-1 border-0 bg-secondary font-normal text-secondary-foreground"
            aria-label={`Szükséges poszt: ${listing.roles.map((role) => crewRoleLabel(role)).join(", ")}`}
            title={listing.roles.map((role) => crewRoleLabel(role)).join(", ")}
          >
            <Users className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate" aria-hidden="true">
              {listing.crewNeeded ? `${listing.crewNeeded} fő · ` : ""}
              {listing.roles.slice(0, 2).map((role) => crewRoleLabel(role)).join(", ")}
              {listing.roles.length > 2 ? ` +${listing.roles.length - 2}` : ""}
            </span>
          </Badge>
          <Badge
            className={`gap-1 border-0 font-normal ${levelBadgeClasses[listing.level]}`}
            aria-label={`Elvárt tapasztalat: ${levelLabels[listing.level]}`}
          >
            <Award className="h-3 w-3" aria-hidden="true" />
            <span aria-hidden="true">{levelLabels[listing.level]}</span>
          </Badge>
        </div>

        {listing.applicationStatus ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <ApplicationBadge status={listing.applicationStatus} />
          </div>
        ) : null}

        <div className="mt-auto flex items-center gap-3 pt-1">
          {/* A link az egész kártyát lefedi, így bárhova lehet koppintani. */}
          <Link
            href={path}
            prefetch={false}
            onClick={open}
            aria-label={`${listing.event}, ${listing.boatName}: részletek`}
            className="inline-flex h-10 shrink-0 items-center text-sm font-medium text-brand-ink underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-2xl hover:underline focus-visible:after:outline-2 focus-visible:after:outline-brand-ink"
          >
            Részletek
          </Link>
          {listing.isOwnListing ? (
            <p className="flex h-10 flex-1 items-center justify-end gap-1.5 text-sm font-medium text-brand-ink">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Saját hirdetés
            </p>
          ) : listing.applicationStatus || isFull ? null : (
            <Link
              href={`${path}?jelentkezem=1`}
              prefetch={false}
              onClick={open}
              aria-label={`Jelentkezés: ${listing.event}, ${listing.boatName}`}
              className="relative z-10 inline-flex h-10 min-w-0 flex-1 items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-white transition-colors hover:bg-brand/90 focus-visible:outline-2 focus-visible:outline-brand-ink"
            >
              Jelentkezés
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}
