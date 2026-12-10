"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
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
import { recallBrowseResults, rememberBrowseResults } from "@/components/listing/browse-memory"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import { type Commitment, type Level } from "@/lib/mock-data"
import { isAdVisibleByDate } from "@/lib/ad-visibility"
import { CREW_ROLES, crewRoleLabel, isCrewRoleKey, normalizeCrewRoles } from "@/lib/crew-roles"
import { listingPath } from "@/lib/listing"

// Poszt-kulcs (lib/crew-roles) vagy a kapitány által beírt egyedi poszt.
type ListingPost = string

export type ListingRow = {
  id: string
  isOwnListing: boolean
  boatName: string
  image: string
  imageFocusX: number
  imageFocusY: number
  commitment: Commitment
  event: string
  location: string
  date: string
  roles: ListingPost[]
  crewNeeded: number | null
  level: Level
  applicationStatus: "pending" | "accepted" | "rejected" | null
  maxApplicants: number | null
  activeApplicationCount: number
}

type BrowseResults = { listings: ListingRow[]; totalCount: number | null; hasMore: boolean; nextPage: number }

const commitmentLabels: Record<Commitment, string> = {
  "egy-verseny": "Csak egy verseny",
  szezon: "Szezonra",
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

const ALL = "osszes"
const PAGE_SIZE = 24

const commitmentFilterLabels: Record<string, string> = {
  [ALL]: "Összes",
  "egy-verseny": "Csak egy verseny",
  szezon: "Hosszútávú / Szezoncsapat",
}

type SortMode = "soon" | "newest"

const sortLabels: Record<SortMode, string> = {
  soon: "Legközelebbi esemény",
  newest: "Legújabb hirdetés",
}

// Server-side mirror of isAdVisibleByDate, so pages and the total count only include ads that can be shown.
function onlyVisibleByDate<T>(query: T): T {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
  return (query as any).or(
    [
      `and(commitment.eq.egy-verseny,or(start_date.is.null,start_date.gte.${today}))`,
      `and(commitment.eq.szezon,or(end_date.is.null,end_date.gte.${today}))`,
      "commitment.is.null",
      "commitment.not.in.(egy-verseny,szezon)",
    ].join(","),
  ) as T
}

// Soonest first; ads without a start date and ties fall back to the newest listing.
function applySort<T>(query: T, sort: SortMode): T {
  const q: any = query
  return (
    sort === "soon"
      ? q.order("start_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false })
      : q.order("created_at", { ascending: false })
  ) as T
}

function toIlikeValue(term: string) {
  const escaped = term.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_").replace(/"/g, '\\"')
  return `"%${escaped}%"`
}

export function BrowseBoats() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const initialPosts = (searchParams.get("post") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(isCrewRoleKey)

  const [commitment, setCommitmentState] = useState<string>(() => searchParams.get("commitment") ?? ALL)
  const [posts, setPostsState] = useState<ListingPost[]>(() => Array.from(new Set(initialPosts)))
  const [level, setLevelState] = useState<string>(() => searchParams.get("level") ?? ALL)
  const [sort, setSortState] = useState<SortMode>(() => (searchParams.get("sort") === "newest" ? "newest" : "soon"))
  const sortRef = useRef<SortMode>(sort)
  const [searchInput, setSearchInput] = useState<string>(() => searchParams.get("q") ?? "")
  const [search, setSearch] = useState<string>(() => searchParams.get("q") ?? "")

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
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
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
  const resultsKey = JSON.stringify([userId, commitment, posts, level, search.trim(), sort])
  const [recalled] = useState(() => recallBrowseResults<BrowseResults>(resultsKey))
  const recalledKey = useRef(recalled ? resultsKey : null)
  const [listingsData, setListingsData] = useState<ListingRow[]>(recalled?.listings ?? [])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadingAds, setLoadingAds] = useState(recalled === null)
  const [hasMore, setHasMore] = useState(recalled?.hasMore ?? true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [totalCount, setTotalCount] = useState<number | null>(recalled?.totalCount ?? null)
  const [nextPage, setNextPage] = useState(recalled?.nextPage ?? 0)

  const loadAdsPage = useCallback(
    async (pageIndex: number, options: { append: boolean }) => {
      if (options.append) {
        setLoadingMore(true)
      } else {
        setLoadingAds(true)
      }
      setLoadError(null)

      const adsSelect = "id, user_id, title, date_text, location, positions, crew_needed, commitment, experience_level, start_date, end_date, max_applicants, image_focus_x, image_focus_y, boat:boats(id, name, image_url, original_image_url)"
      const from = pageIndex * PAGE_SIZE
      const to = from + PAGE_SIZE - 1

      const trimmedSearch = search.trim()
      let matchingBoatIds: string[] = []

      if (trimmedSearch) {
        const { data: matchingBoats, error: boatSearchError } = await supabase
          .from("boats")
          .select("id")
          .ilike("name", `%${trimmedSearch}%`)

        if (boatSearchError) {
          console.error("Hajónév keresési hiba:", boatSearchError)
        } else {
          matchingBoatIds = (matchingBoats ?? []).map((boat: any) => String(boat.id))
        }
      }

      function applyFilters<T>(query: T): T {
        let next = onlyVisibleByDate((query as any).eq("is_active", true))

        if (commitment !== ALL) {
          next = next.eq("commitment", commitment)
        }

        if (level !== ALL) {
          next = next.eq("experience_level", level)
        }

        if (posts.length > 0) {
          next = next.overlaps("positions", posts)
        }

        if (trimmedSearch) {
          const ilikeValue = toIlikeValue(trimmedSearch)
          const orParts = [`title.ilike.${ilikeValue}`, `location.ilike.${ilikeValue}`, `captain_note.ilike.${ilikeValue}`]
          if (matchingBoatIds.length > 0) {
            orParts.push(`boat_id.in.(${matchingBoatIds.join(",")})`)
          }
          next = next.or(orParts.join(","))
        }

        return applySort(next, sort).range(from, to)
      }

      const { data: adsData, count: adsCount, error: adsError } = await applyFilters(
        supabase.from("ads").select(adsSelect, { count: "exact" }),
      )

      if (adsError) {
        console.error("Hirdetések lekérdezési hiba:", adsError)
        setLoadError("A hirdetések betöltése nem sikerült. Próbáld újra később.")
        setLoadingAds(false)
        setLoadingMore(false)
        return
      }

      const data: any[] = adsData ?? []
      const count: number | null = adsCount ?? null

      const activeApplications = new Map<string, number>()
      const adIds = data.map((ad: any) => String(ad.id))
      if (adIds.length > 0) {
        const { data: applicationCounts, error: applicationCountsError } = await supabase
          .from("public_application_counts")
          .select("ad_id, active_application_count")
          .in("ad_id", adIds)

        if (applicationCountsError) {
          console.error("Jelentkezési darabszámok lekérdezési hiba:", applicationCountsError)
          setLoadError("A hirdetések jelentkezési adatait nem sikerült betölteni. Próbáld újra később.")
          setLoadingAds(false)
          setLoadingMore(false)
          return
        }
        for (const row of applicationCounts ?? []) activeApplications.set(String(row.ad_id), row.active_application_count)
      }

      const ownApplications = new Map<string, "pending" | "accepted" | "rejected">()
      if (userId && adIds.length > 0) {
        const { data: rows, error } = await supabase.from("applications").select("ad_id, status").eq("user_id", userId).in("ad_id", adIds)
        if (error) console.error("Felhasználói jelentkezések lekérdezési hiba:", error)
        for (const row of rows ?? []) ownApplications.set(String(row.ad_id), row.status === "accepted" || row.status === "rejected" ? row.status : "pending")
      }

      const visibleAds = (data ?? []).filter((ad: any) => isAdVisibleByDate(ad))

      const mapped: ListingRow[] = visibleAds.map((ad: any) => {
        const roles = normalizeCrewRoles(ad.positions)
        return {
          id: ad.id,
          isOwnListing: Boolean(userId && ad.user_id === userId),
          boatName: ad.boat?.name ?? "Névtelen hajó",
          image: ad.boat?.original_image_url ?? ad.boat?.image_url ?? "/placeholder.svg",
          imageFocusX: typeof ad.image_focus_x === "number" ? ad.image_focus_x : 50,
          imageFocusY: typeof ad.image_focus_y === "number" ? ad.image_focus_y : 50,
          commitment: (ad.commitment === "szezon" ? "szezon" : "egy-verseny") as Commitment,
          event: ad.title ?? "",
          location: ad.location ?? "",
          date: ad.date_text ?? "",
          roles: roles.length > 0 ? roles : ["mancsaft"],
          crewNeeded: typeof ad.crew_needed === "number" ? ad.crew_needed : null,
          level: (ad.experience_level ?? "halado") as Level,
          applicationStatus: ownApplications.get(String(ad.id)) ?? null,
          maxApplicants: typeof ad.max_applicants === "number" ? ad.max_applicants : null,
          activeApplicationCount: activeApplications.get(String(ad.id)) ?? 0,
        }
      })

      setListingsData((prev) => (options.append ? [...prev, ...mapped] : mapped))
      setTotalCount(count)
      setHasMore(count !== null ? from + data.length < count : data.length === PAGE_SIZE)
      setNextPage(pageIndex + 1)
      setLoadingAds(false)
      setLoadingMore(false)
    },
    [userId, commitment, posts, level, search, sort],
  )

  useEffect(() => {
    if (authStatus === "loading") return
    if (recalledKey.current === resultsKey) return
    recalledKey.current = null
    setNextPage(0)
    setHasMore(true)
    void loadAdsPage(0, { append: false })
    // A resultsKey ugyanazokból áll, mint a loadAdsPage függőségei.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAdsPage, authStatus])

  useEffect(() => {
    if (!loadingAds && !loadingMore && !loadError) rememberBrowseResults(resultsKey, { listings: listingsData, totalCount, hasMore, nextPage } satisfies BrowseResults)
    // Csak kész találatot jegyzünk meg.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingsData, totalCount, hasMore, nextPage, loadingAds, loadingMore, loadError])

  const filterTriggerClass = "h-8 w-full sm:w-56"

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Szabad helyek a fedélzeten
        </h1>
        <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
          Böngéssz a hajók szabad helyei között, szűrj elköteleződés, szerepkör és tapasztalat szerint, majd jelentkezz egy
          rövid üzenettel.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <FilterField label="Keresés">
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Hajónév, esemény vagy helyszín..."
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-56"
            aria-label="Keresés hajónév, esemény vagy helyszín alapján"
          />
        </FilterField>

        <FilterField label="Elköteleződés típusa">
          <Select value={commitment} onValueChange={(v) => setCommitment(v as string)}>
            <SelectTrigger className={filterTriggerClass}>
              <SelectValue>{(v: string) => commitmentFilterLabels[v] ?? "Összes"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Összes</SelectItem>
              <SelectItem value="egy-verseny">Csak egy verseny</SelectItem>
              <SelectItem value="szezon">Hosszútávú / Szezoncsapat</SelectItem>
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
            <BoatCard key={listing.id} listing={listing} />
          ))}
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <Sailboat className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 font-medium text-foreground">Nincs a szűrőknek megfelelő szabad hely</p>
          <p className="mt-1 text-sm text-muted-foreground">Próbálj lazítani a szűrési feltételeken.</p>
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

// Egy hirdetés a listában; a feladáskor az előnézet is ez.
export function BoatCard({ listing }: { listing: ListingRow }) {
  const isFull = listing.maxApplicants !== null && listing.activeApplicationCount >= listing.maxApplicants
  const path = listingPath({ id: listing.id, title: listing.event })

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg">
      <div className="relative h-44 w-full shrink-0 overflow-hidden bg-brand-soft">
        <Image
          src={listing.image || "/placeholder.svg"}
          alt={`${listing.boatName} vitorlás hajó`}
          fill
          loading="eager"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          style={{ objectPosition: `${listing.imageFocusX}% ${listing.imageFocusY}%` }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
          aria-hidden="true"
        />

        <div className="absolute left-3 top-3">
          <Badge
            className={
              listing.commitment === "szezon"
                ? "border-0 bg-brand-teal text-white shadow-sm"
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
