"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Sailboat, Search, SlidersHorizontal, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { noteOpenedFromBrowse, recallBrowseResults, rememberBrowseResults, takeOpenedFromBrowse } from "@/components/listing/browse-memory"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import {
  ALL,
  browseResultsKey,
  loadBrowsePage,
  loadCommitmentCounts,
  loadFilteredCount,
  readBrowseFilters,
  type BrowseFilters,
  type BrowseResults,
  type CommitmentCounts,
  type LevelCounts,
  type ListingRow,
  type SortMode,
} from "@/lib/browse-listings"
import { activeFilterCount, groupListings, isOffSeason, levelSections, postedLabel, relaxOptions, type ListingGroup, type RelaxOption } from "@/lib/browse-groups"
import { capitalizeFirst } from "@/lib/event-format"
import { listingPath } from "@/lib/listing"
import { BrowseListingRow } from "@/components/browse/listing-row"
import { BEGINNER_TOGGLE, COMMITMENT_OPTIONS, FilterControls, LevelSwitch, type LevelToggle } from "@/components/browse/filter-controls"
import { useViewerLevel } from "@/components/browse/use-viewer-level"
import { ListingAlertOffer } from "@/components/listing-alerts/listing-alert-offer"

export type { ListingRow } from "@/lib/browse-listings"

// Kevés hirdetésnél (legfeljebb ennyi, szűrő nélkül) a lista alatt elmondjuk, hogy hétről hétre jönnek az újak.
const FEW_LISTINGS = 5

// 380 px alatt (360-as telefon) rövidebb a kereső helykitöltője. A szerver a hosszabbat rajzolja, betöltés után vált.
const NARROW_QUERY = "(max-width: 379px)"
const narrowMedia = () => (typeof window.matchMedia === "function" ? window.matchMedia(NARROW_QUERY) : null)
function subscribeNarrow(onChange: () => void) {
  const media = narrowMedia()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}
function useNarrowPhone() {
  return useSyncExternalStore(subscribeNarrow, () => narrowMedia()?.matches ?? false, () => false)
}

// A darabszámok (csíkok, szűrőlazítás) a Mire szól? szűrőtől és a látogatótól függetlenek.
function countsKey(filters: BrowseFilters) {
  return JSON.stringify([filters.posts, filters.level, filters.search.trim()])
}

// initial: a szerver által betöltött első lap a vendég szemével (key: browseResultsKey). Így az oldal JavaScript nélkül
// is mutatja a hirdetéseket, és betöltéskor nincs töltő-váz.
export function BrowseBoats({ initial }: { initial?: { key: string; results: BrowseResults } }) {
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const [initialFilters] = useState(() => readBrowseFilters(searchParams))
  const [commitment, setCommitment] = useState<string>(initialFilters.commitment)
  const [posts, setPosts] = useState<string[]>(initialFilters.posts)
  const [level, setLevel] = useState<string>(initialFilters.level)
  const [sort, setSort] = useState<SortMode>(initialFilters.sort)
  const [searchInput, setSearchInput] = useState<string>(initialFilters.search)
  const [search, setSearch] = useState<string>(initialFilters.search)
  const [sheetOpen, setSheetOpen] = useState(false)
  const narrowPhone = useNarrowPhone()

  function updateUrl(next: BrowseFilters) {
    const params = new URLSearchParams()
    if (next.commitment !== ALL) params.set("commitment", next.commitment)
    if (next.posts.length > 0) params.set("post", next.posts.join(","))
    if (next.level !== ALL) params.set("level", next.level)
    if (next.search.trim()) params.set("q", next.search.trim())
    if (next.sort !== "soon") params.set("sort", next.sort)

    const qs = params.toString()
    // Csak a címsor változik: a szerver az első lapot rajzolja, a szűrés eredményét a böngésző tölti be, így nem kell
    // minden szűrőváltásnál újra lekérni az oldalt.
    window.history.replaceState(window.history.state, "", qs ? `${pathname}?${qs}` : pathname)
  }

  const filters: BrowseFilters = { commitment, posts, level, search, sort }

  function applyFilters(patch: Partial<BrowseFilters>) {
    const next = { ...filters, ...patch }
    setCommitment(next.commitment)
    setPosts(next.posts)
    setLevel(next.level)
    setSort(next.sort)
    if (patch.search !== undefined) {
      setSearchInput(patch.search)
      setSearch(patch.search)
    }
    updateUrl(next)
  }

  function togglePost(value: string) {
    applyFilters({ posts: posts.includes(value) ? posts.filter((item) => item !== value) : [...posts, value] })
  }

  useEffect(() => {
    if (searchInput === search) return
    const timeoutId = window.setTimeout(() => {
      setSearch(searchInput)
      updateUrl({ commitment, posts, level, search: searchInput, sort })
    }, 300)

    return () => window.clearTimeout(timeoutId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  const { status: authStatus, user } = useAuth()
  const userId = user?.id ?? null
  // A belépett matróz elöl a szintjéhez illő hirdetéseket kapja (vendégnél, kapitánynál, profinál és szint nélkül fit null).
  const viewer = useViewerLevel(userId)
  const fit = viewer.fit
  const fitKey = fit?.join(",") ?? null
  // Egy hirdetés oldaláról visszalépve a korábbi találatok rögtön megjelennek, így a görgetés is a helyén marad.
  const resultsKey = browseResultsKey(userId, filters, fit)
  const [recalled] = useState(() => recallBrowseResults<BrowseResults>(resultsKey) ?? (initial?.key === resultsKey ? initial.results : null))
  const recalledKey = useRef(recalled ? resultsKey : null)
  // Visszalépéskor a megnyitott hirdetés sora 2 mp-ig kiemelt (csak ha a találatok a memóriából jöttek).
  const [openedPath, setOpenedPath] = useState<string | null>(null)
  const openedTaken = useRef(false)
  useEffect(() => {
    if (openedTaken.current) return
    openedTaken.current = true
    const path = takeOpenedFromBrowse()
    // A memória csak a böngészőben él, ezért nem lehet a kezdőállapotban (a szerver és a hidratálás ne térjen el).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (path && recalled) setOpenedPath(path)
    // Csak betöltéskor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!openedPath) return
    const timeoutId = window.setTimeout(() => setOpenedPath(null), 2000)
    return () => window.clearTimeout(timeoutId)
  }, [openedPath])
  // Bejelentkezés után ugyanazok a hirdetések jönnek a saját jelöléseikkel: addig a régiek maradnak, töltő-váz nélkül.
  const shownFilters = useRef(recalled ? browseResultsKey(null, filters) : null)
  const [listingsData, setListingsData] = useState<ListingRow[]>(recalled?.listings ?? [])
  // append: a további lapok betöltése akadt el, a már látható hirdetések maradnak.
  const [loadError, setLoadError] = useState<{ message: string; append: boolean } | null>(null)
  const [loadingAds, setLoadingAds] = useState(recalled === null)
  const [hasMore, setHasMore] = useState(recalled?.hasMore ?? true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [totalCount, setTotalCount] = useState<number | null>(recalled?.totalCount ?? null)
  const [nextPage, setNextPage] = useState(recalled?.nextPage ?? 0)
  const [levelCounts, setLevelCounts] = useState<LevelCounts | null>(recalled?.levelCounts ?? null)

  const loadAdsPage = useCallback(
    async (pageIndex: number, options: { append: boolean; quiet?: boolean }) => {
      if (options.append) {
        setLoadingMore(true)
      } else if (!options.quiet) {
        setLoadingAds(true)
      }
      setLoadError(null)

      const current = { commitment, posts, level, search, sort }
      const page = await loadBrowsePage(supabase, current, pageIndex, userId, fit).catch((error: unknown) => {
        console.error("Hirdetések betöltési hiba:", error)
        return { ok: false as const, message: "A hirdetések betöltése nem sikerült." }
      })
      if (!page.ok) {
        setLoadError({ message: page.message, append: options.append })
        setLoadingAds(false)
        setLoadingMore(false)
        return
      }

      setListingsData((prev) => (options.append ? [...prev, ...page.listings] : page.listings))
      setTotalCount(page.totalCount)
      setLevelCounts(page.levelCounts ?? null)
      setHasMore(page.hasMore)
      setNextPage(pageIndex + 1)
      setLoadingAds(false)
      setLoadingMore(false)
      shownFilters.current = browseResultsKey(null, current)
    },
    // A fit a fitKey-jel együtt változik.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, fitKey, commitment, posts, level, search, sort],
  )

  useEffect(() => {
    if (authStatus === "loading") return
    // Belépve megvárjuk a szintet, hogy a lista egyszer, a végleges sorrendben frissüljön.
    if (!viewer.ready) return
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
  }, [loadAdsPage, authStatus, viewer.ready])

  useEffect(() => {
    if (!loadingAds && !loadingMore && !loadError) rememberBrowseResults(resultsKey, { listings: listingsData, totalCount, hasMore, nextPage, levelCounts } satisfies BrowseResults)
    // Csak kész találatot jegyzünk meg.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingsData, totalCount, hasMore, nextPage, levelCounts, loadingAds, loadingMore, loadError])

  // A három csík darabszáma a többi szűrő szerint; a szűrőváltás után 300 ms-mal, hogy gépelés közben ne kérdezzünk.
  const currentCountsKey = countsKey(filters)
  const [counts, setCounts] = useState<{ key: string; value: CommitmentCounts } | null>(null)
  useEffect(() => {
    let active = true
    const requested = { commitment, posts, level, search, sort }
    const timeoutId = window.setTimeout(() => {
      // A darabszám csak kiegészítés: ha nem jön meg, a csíkok szám nélkül maradnak.
      loadCommitmentCounts(supabase, requested)
        .then((value) => {
          if (active && value) setCounts({ key: countsKey(requested), value })
        })
        .catch((error) => console.error("A csíkok darabszáma nem töltődött be:", error))
    }, 300)
    return () => {
      active = false
      window.clearTimeout(timeoutId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCountsKey])
  const commitmentCounts = counts?.key === currentCountsKey ? counts.value : null

  // A rendezés nem szűr: üres találatnál csak akkor kérjük a szűrők lazítását, ha valóban van beállított szűrő.
  const filtersActive = commitment !== ALL || posts.length > 0 || level !== ALL || search.trim() !== ""
  const emptyWithFilters = !loadingAds && !loadError && listingsData.length === 0 && filtersActive

  // Üres találatnál az első két elhagyható szűrő darabszáma; ami nem ad találatot, az nem kap gombot.
  const relaxKey = browseResultsKey(null, filters)
  const [relaxed, setRelaxed] = useState<{ key: string; options: (RelaxOption & { count: number })[] } | null>(null)
  useEffect(() => {
    if (!emptyWithFilters) return
    let active = true
    const requested = { commitment, posts, level, search, sort }
    const options = relaxOptions(requested).slice(0, 2)
    Promise.all(options.map((option) => loadFilteredCount(supabase, { ...requested, ...option.patch })))
      .then((found) => {
        if (!active) return
        const withCounts = options.map((option, index) => ({ ...option, count: found[index] ?? 0 })).filter((option) => option.count > 0)
        setRelaxed({ key: browseResultsKey(null, requested), options: withCounts })
      })
      // Darabszám nélkül csak a „Szűrők törlése” marad.
      .catch((error) => console.error("A szűrőlazítás darabszáma nem töltődött be:", error))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emptyWithFilters, relaxKey])
  const relaxButtons = relaxed?.key === relaxKey ? relaxed.options : []

  // A szint szerinti két szakasz csak a matróz saját szintje szerinti lekérdezés eredményén (fit) értelmes.
  const sections = useMemo(() => (fit ? levelSections(listingsData, { sort, hasMore, levelCounts }) : null), [fit, listingsData, sort, hasMore, levelCounts])
  const groups = useMemo(() => groupListings(listingsData, { sort, hasMore }), [listingsData, sort, hasMore])
  // „Csak nekem illők”: kezdőnél mindig, haladónál csak ha van nem illő (profi) hirdetés, vagy már be van kapcsolva.
  const ownLevelValue = viewer.level === "kezdo" ? "kezdo" : viewer.level === "halado" ? "halado" : null
  const ownToggleShown = ownLevelValue !== null && (ownLevelValue === "kezdo" || level === ownLevelValue || (levelCounts?.rest ?? 0) > 0)
  const levelToggle: LevelToggle = ownToggleShown && ownLevelValue ? { label: "Csak nekem illők", value: ownLevelValue } : BEGINNER_TOGGLE
  const levelBar = ownToggleShown && ownLevelValue
    ? ownLevelValue === "kezdo"
      ? { lead: "Kezdő szinted szerint:", rest: "elöl a kezdőbarát helyek." }
      : { lead: "Haladó szinted szerint:", rest: "elöl a hozzád illő helyek." }
    : null
  const shownTotal = totalCount ?? listingsData.length
  const countText = loadingAds
    ? "Hirdetések betöltése…"
    : search.trim()
      ? `Keresve: ${shownTotal} találat`
      : filtersActive
        ? `Szűrve: ${shownTotal} találat`
        : `${shownTotal} hirdetés`
  const filterCount = activeFilterCount(filters)
  const remaining = totalCount !== null ? Math.max(totalCount - listingsData.length, 0) : null
  const hasOwnListing = listingsData.some((listing) => listing.isOwnListing)
  const fewResults = !loadingAds && !loadError && !hasMore && listingsData.length > 0 && listingsData.length <= FEW_LISTINGS
  const few = fewResults && !filtersActive
  const fewWithFilters = fewResults && filtersActive
  // „Szólj, ha lesz ilyen hely” az üres és a kevés találat mellett (components/listing-alerts).
  const alertOffer = (centered: boolean) => (
    <ListingAlertOffer filters={{ posts, commitment, search }} userId={userId} level={userId ? viewer.level : undefined} centered={centered} />
  )
  const offSeason = isOffSeason()
  const postListingHref = userId ? "/kapitany-dashboard?hirdetes=uj" : "/?auth=register"
  const showsFullError = loadError !== null && (!loadError.append || listingsData.length === 0)

  const filterControls = {
    commitment,
    posts,
    level,
    levelToggle,
    sort,
    counts: commitmentCounts,
    onCommitment: (value: string) => applyFilters({ commitment: value }),
    onTogglePost: togglePost,
    onLevel: (value: string) => applyFilters({ level: value }),
    onSort: (value: SortMode) => applyFilters({ sort: value }),
  }

  // Egy keresőmező a telefonos sávban, egy a gépes szűrőoszlopban; mindig csak az egyik látszik.
  const searchField = (className: string, placeholder = "Hajó, típus, verseny…") => (
    <label className={`flex h-11 min-w-0 items-center gap-2 rounded-xl border border-input bg-card px-3 text-muted-foreground transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 ${className}`}>
      <Search className="size-4.5 shrink-0" aria-hidden="true" />
      <input
        type="search"
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
        placeholder={placeholder}
        aria-label="Keresés hajóra, típusra, versenyre, helyszínre"
        className="h-full w-full min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground lg:text-[15px]"
      />
    </label>
  )

  const retry = () => {
    if (loadError?.append && listingsData.length > 0) void loadAdsPage(nextPage, { append: true })
    else void loadAdsPage(0, { append: false })
  }

  const errorBox = (
    <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-destructive">
      <div>
        <p className="font-bold">A hirdetések betöltése nem sikerült</p>
        <p className="mt-1 text-sm">Lehet, hogy gyenge a térerő. A szűrőid megmaradtak.</p>
      </div>
      <Button type="button" className="h-11 self-start bg-brand px-5 font-bold text-white hover:bg-brand/90" onClick={retry}>
        Újra
      </Button>
    </div>
  )

  return (
    <section className="mx-auto w-full max-w-6xl pb-14 lg:grid lg:max-w-[1240px] lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-6 lg:pt-10 min-[112.5rem]:max-w-[1640px] min-[112.5rem]:grid-cols-[300px_minmax(0,1fr)]">
      <aside aria-label="Szűrés" className="sticky top-[calc(85px+env(safe-area-inset-top))] hidden max-h-[calc(100dvh-101px)] flex-col gap-5 overflow-y-auto rounded-2xl border border-border bg-card p-5 lg:flex">
        <h2 className="text-lg font-bold text-foreground">Szűrés</h2>
        {searchField("")}
        <FilterControls variant="aside" {...filterControls} />
      </aside>

      <div className="min-w-0">
        <div className="px-4 pt-5 sm:px-6 lg:px-0 lg:pt-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground lg:text-[32px]">
            Szabad helyek<span className="hidden lg:inline"> a fedélzeten</span>
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground lg:mt-1 lg:text-[15px]" aria-live="polite">
            {countText}
          </p>
        </div>

        {/* Telefonon a kereső és a Szűrők gomb görgetéskor a fejléc alatt marad. A fejléc (site-navbar) 640 px alatt
            kétsoros: 60 px + a menüsor 44 px + két vonal; fölötte egysoros: 68 px + vonal. */}
        <div className="sticky top-[calc(106px+env(safe-area-inset-top))] z-30 flex gap-2 bg-background px-4 py-2.5 sm:top-[calc(69px+env(safe-area-inset-top))] sm:px-6 lg:hidden">
          {searchField("flex-1", narrowPhone ? "Hajó, verseny, hely" : undefined)}
          <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
            <DialogTrigger
              render={
                <button
                  type="button"
                  className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 font-semibold transition-colors ${
                    filterCount > 0 ? "border-brand-ink bg-brand-soft text-brand-ink" : "border-border bg-card text-foreground"
                  }`}
                />
              }
            >
              <SlidersHorizontal className="size-4.5" aria-hidden="true" />
              {filterCount > 0 ? `Szűrők · ${filterCount}` : "Szűrők"}
            </DialogTrigger>
            <DialogContent sheet showCloseButton={false} aria-modal="true" className="flex max-h-[calc(var(--sheet-max-h)-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-h-(--dialog-max-h) sm:max-w-md">
              <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden="true" />
              <div className="flex shrink-0 items-center justify-between px-4 pt-2 pb-1">
                <DialogTitle className="text-xl font-bold">Szűrés</DialogTitle>
                <DialogClose
                  render={
                    <button type="button" aria-label="Bezárás" className="inline-flex size-11 items-center justify-center rounded-xl bg-secondary text-foreground" />
                  }
                >
                  <XIcon className="size-5" aria-hidden="true" />
                </DialogClose>
              </div>
              <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
                <FilterControls variant="sheet" {...filterControls} />
              </div>
              <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] gap-3 border-t border-border px-4 pt-3 pb-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 px-5 text-[15px] font-semibold"
                  onClick={() => applyFilters({ commitment: ALL, posts: [], level: ALL, sort: "soon" })}
                >
                  Törlés
                </Button>
                <DialogClose render={<Button type="button" className="h-12 bg-brand text-[15px] font-bold text-white hover:bg-brand/90" />}>
                  {loadingAds ? (
                    "Hirdetések mutatása"
                  ) : (
                    <span>
                      {shownTotal} hirdetés<span className="max-[379px]:hidden"> mutatása</span>
                    </span>
                  )}
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* A csíkok vízszintesen görgethetők, ha nem férnek ki. */}
        <div role="group" aria-label="Mire szól?" className="flex gap-2 overflow-x-auto px-4 pt-1 pb-3 sm:px-6 lg:hidden">
          {COMMITMENT_OPTIONS.map((option) => {
            const selected = commitment === option.value
            const count = commitmentCounts?.[option.countKey]
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => applyFilters({ commitment: option.value })}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                  selected ? "border-brand bg-brand text-white" : "border-border bg-card text-foreground"
                }`}
              >
                {option.label}
                {count !== undefined ? <span className={selected ? "font-medium text-white" : "font-medium text-muted-foreground"}>{count}</span> : null}
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-5 px-4 pt-1 sm:px-6 lg:px-0 lg:pt-6">
          {hasOwnListing ? (
            <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-ink">
              A saját hirdetéseidet a{" "}
              <Link href="/kapitany-dashboard" className="font-bold underline-offset-4 hover:underline">
                Hajóm
              </Link>{" "}
              oldalon szerkesztheted. Itt úgy látod őket, ahogy a matrózok.
            </p>
          ) : null}

          {levelBar ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-brand-ink">
              <p className="text-sm">
                <span className="font-bold">{levelBar.lead}</span> {levelBar.rest}
              </p>
              <span className="flex shrink-0 items-center gap-2 text-sm font-semibold">
                <span id="szint-sav" className="max-[379px]:sr-only">{levelToggle.label}</span>
                <LevelSwitch toggle={levelToggle} level={level} onLevel={(value) => applyFilters({ level: value })} labelledBy="szint-sav" />
              </span>
            </div>
          ) : null}

          {showsFullError ? (
            errorBox
          ) : loadingAds ? (
            <div aria-busy="true">
              <span className="sr-only">Hirdetések betöltése</span>
              <Skeleton className="mb-2 h-3 w-28" />
              <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:gap-3 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent xl:grid-cols-2 min-[112.5rem]:grid-cols-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex gap-3 p-3 lg:rounded-2xl lg:border lg:border-border lg:bg-card">
                    <Skeleton className="size-[60px] shrink-0 rounded-xl min-[380px]:size-[72px] lg:size-24" />
                    <div className="flex flex-1 flex-col gap-2 pt-1">
                      <Skeleton className="h-3.5 w-4/5" />
                      <Skeleton className="h-3 w-3/5" />
                      <Skeleton className="h-3 w-2/5" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : listingsData.length > 0 ? (
            sections ? (
              sections.map((section) => (
                <section key={section.key} aria-labelledby={`szakasz-${section.key}`} className="flex flex-col gap-4">
                  <div>
                    <h2 id={`szakasz-${section.key}`} className="text-sm font-bold tracking-wide text-foreground uppercase">
                      {section.label} · {section.count}
                    </h2>
                    {section.note ? <p className="mt-0.5 text-sm text-muted-foreground">{section.note}</p> : null}
                  </div>
                  {section.groups.map((group) => (
                    <ListingGroupList key={group.key} group={group} idPrefix={section.key} heading="h3" sort={sort} openedPath={openedPath} />
                  ))}
                </section>
              ))
            ) : (
              groups.map((group) => <ListingGroupList key={group.key} group={group} idPrefix="csoport" heading="h2" sort={sort} openedPath={openedPath} />)
            )
          ) : (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
              <Sailboat className="size-10 text-muted-foreground" aria-hidden="true" />
              {filtersActive ? (
                <>
                  <p className="mt-4 text-lg font-bold text-foreground">Nincs a szűrőknek megfelelő szabad hely</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {relaxButtons.length > 0 ? "Egy szűrő elhagyásával ennyi helyet találsz:" : "Próbálj lazítani a szűrési feltételeken."}
                  </p>
                  <div className="mt-5 flex w-full max-w-xs flex-col gap-2">
                    {relaxButtons.map((option, index) => (
                      <Button
                        key={option.key}
                        type="button"
                        variant={index === 0 ? "default" : "outline"}
                        className={`h-11 font-semibold ${index === 0 ? "bg-brand text-white hover:bg-brand/90" : ""}`}
                        onClick={() => applyFilters(option.patch)}
                      >
                        {option.label}: {option.count} hely
                      </Button>
                    ))}
                    {alertOffer(true)}
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 font-semibold text-brand-ink"
                      onClick={() => applyFilters({ commitment: ALL, posts: [], level: ALL, search: "" })}
                    >
                      Szűrők törlése
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-4 text-lg font-bold text-foreground">Most épp nincs meghirdetett szabad hely</p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    {offSeason ? "A szezon áprilisban indul, hétről hétre jönnek az új helyek." : "Hétről hétre jönnek az új helyek."}
                  </p>
                  <div className="mt-5 flex w-full max-w-xs flex-col gap-2">{alertOffer(true)}</div>
                  <CallToAction userId={userId} postListingHref={postListingHref} centered />
                </>
              )}
            </div>
          )}

          {loadError && !showsFullError ? errorBox : null}

          {few ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 lg:p-5">
              {userId ? (
                <>
                  <p className="text-[17px] font-bold text-foreground">Hétről hétre jönnek az új helyek</p>
                  <p className="text-sm text-muted-foreground">
                    {offSeason ? "A szezon áprilisban indul. " : ""}Szólunk, ha lesz új hely, vagy a kezdőlapon a szintedhez illő új helyeket is látod.
                  </p>
                  {alertOffer(false)}
                  <Link
                    href="/"
                    className="mt-1 inline-flex h-11 items-center justify-center self-start rounded-xl border border-border px-4 font-semibold text-brand-ink hover:bg-muted"
                  >
                    Vissza a kezdőlapra
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-[17px] font-bold text-foreground">Most {listingsData.length} hirdetés van</p>
                  <p className="text-sm text-muted-foreground">
                    {offSeason ? "A szezon áprilisban indul, addig hétről hétre jönnek az új helyek. " : "Hétről hétre jönnek az új helyek. "}
                    Regisztrálj, és egy koppintással jelentkezhetsz, ha megtaláltad a hajódat.
                  </p>
                  {alertOffer(false)}
                  <CallToAction userId={userId} postListingHref={postListingHref} />
                </>
              )}
            </div>
          ) : fewWithFilters ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 lg:p-5">
              <p className="text-[17px] font-bold text-foreground">Kevés ilyen hely van most</p>
              <p className="text-sm text-muted-foreground">Szólunk, ha feladnak még egyet, ami illik ehhez.</p>
              {alertOffer(false)}
            </div>
          ) : null}

          {!loadingAds && !showsFullError && hasMore && listingsData.length > 0 ? (
            <div className="flex flex-col items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-12 w-full bg-card font-bold sm:w-auto sm:px-8"
                disabled={loadingMore}
                onClick={() => void loadAdsPage(nextPage, { append: true })}
              >
                {loadingMore ? "Betöltés…" : remaining !== null ? `További hirdetések (még ${remaining})` : "További hirdetések"}
              </Button>
              {totalCount !== null ? (
                <p className="text-[13px] text-muted-foreground">
                  Betöltve: {listingsData.length} / {totalCount} hirdetés
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}

// Egy csoport (szezon, hónap) fejléccel és a soraival; a szint szerinti szakaszokban h3, különben h2 a fejléc.
function ListingGroupList({ group, idPrefix, heading: Heading, sort, openedPath }: { group: ListingGroup; idPrefix: string; heading: "h2" | "h3"; sort: SortMode; openedPath: string | null }) {
  const id = `${idPrefix}-${group.key}`
  return (
    <section aria-labelledby={id}>
      <Heading id={id} className="mb-2 text-[13px] font-bold tracking-wide text-muted-foreground uppercase">
        {capitalizeFirst(group.label)}
        {group.count !== null ? ` · ${group.count}` : ""}
      </Heading>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:gap-3 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent xl:grid-cols-2 min-[112.5rem]:grid-cols-3">
        {group.items.map((listing) => (
          <li key={listing.id}>
            <BrowseListingRow
              listing={listing}
              onOpen={noteOpenedFromBrowse}
              inList
              posted={sort === "newest" ? postedLabel(listing.createdAt) : null}
              highlighted={openedPath !== null && openedPath === listingPath({ id: listing.id, title: listing.event })}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

// Üres és kevés hirdetésnél: vendégnek regisztráció, és a kapitányoknak hirdetésfeladás.
// centered: az üres lista közepén; különben a kevés hirdetés dobozában, balra igazítva.
function CallToAction({ userId, postListingHref, centered = false }: { userId: string | null; postListingHref: string; centered?: boolean }) {
  return (
    <div className={`mt-3 flex w-full flex-col gap-2 sm:w-auto sm:flex-row ${centered ? "max-w-sm sm:max-w-none sm:justify-center" : "sm:self-start"}`}>
      {userId ? null : (
        <Link href="/?auth=register" className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand/90">
          Regisztrálok
        </Link>
      )}
      <Link
        href={postListingHref}
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 py-2 text-center text-[15px] font-semibold text-brand-ink hover:bg-muted sm:whitespace-nowrap"
      >
        Kapitány vagy? Hirdess szabad helyet
      </Link>
    </div>
  )
}
