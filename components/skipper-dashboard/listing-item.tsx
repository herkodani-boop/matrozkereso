"use client"

import { Share2, Trash2, Archive, PencilLine, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Listing } from "@/components/skipper-dashboard/types"
import { listingWanted, listingWhenAndWhere } from "@/components/skipper-dashboard/listings"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import { type ListingView, APPLICANT_PAGE_SIZE } from "@/components/skipper-dashboard/use-listing-view"
import type { TeamActions } from "@/components/skipper-dashboard/use-team-actions"
import type { ListingActions } from "@/components/skipper-dashboard/use-listing-actions"
import type { ProfileDialogState } from "@/components/skipper-dashboard/use-profile-dialog"
import { ApplicantCard } from "@/components/skipper-dashboard/applicant-card"
import { Skeleton } from "@/components/ui/skeleton"

export function ListingItem({
  data,
  view,
  team,
  listingActions,
  profileDialog,
  listing,
}: {
  data: DashboardData
  view: ListingView
  team: TeamActions
  listingActions: ListingActions
  profileDialog: ProfileDialogState
  listing: Listing
}) {
  const { applicantsLoading, applicantsLoadError, setListingsRefreshKey } = data
  const {
    setApplicantFilter,
    setApplicantLimit,
    applicantSearch,
    setApplicantSearch,
    setPinnedApplicantIds,
    toggleListing,
    selected,
    applicantCounts,
    activeApplicantFilter,
    normalizedApplicantSearch,
    filteredApplicants,
    visibleApplicants,
    livePendingCount,
  } = view
  const {
    listingMutatingId,
    setConfirmDeleteId,
    setConfirmArchiveId,
    setEditingListingId,
    shareContactOnAccept,
    applicantMutationRef,
    updateShareContactOnAccept,
    shareListing,
  } = listingActions

  const isOpen = listing.id === selected.id
  const count = livePendingCount(listing)
  const chip = listing.isCancelled ? "Elmaradt" : !listing.isActive ? "Lezárt" : listing.isHistorical ? "Lejárt" : null
  // eslint-disable-next-line react-hooks/refs -- rajzoláskor olvassuk, mint eddig; a ref minden változását állapotfrissítés is követi
  const actionsDisabled = listingMutatingId !== null || applicantMutationRef.current.size > 0
  const actionButton = "flex h-[58px] flex-col items-center justify-center gap-1 rounded-lg border border-border bg-card text-[13px] font-semibold leading-tight text-brand-ink transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-brand-ink disabled:cursor-not-allowed disabled:opacity-50 sm:h-11 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm"
  return (
    <div
      key={listing.id}
      className={`border-b border-border/70 border-l-4 last:border-b-0 ${isOpen ? "border-l-brand bg-brand-soft" : "border-l-transparent"}`}
    >
    <div className={isOpen ? "bg-card" : ""}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => toggleListing(listing.id)}
        className={`flex w-full items-start gap-2.5 py-4 pl-3.5 pr-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ink sm:pl-5 sm:pr-4 ${isOpen ? "" : "hover:bg-secondary/40"}`}
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`min-w-0 break-words text-[17px] font-semibold leading-snug ${listing.isHistorical ? "text-muted-foreground" : "text-foreground"}`}>{listing.event}</span>
            {chip ? <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary">{chip}</Badge> : null}
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{listingWhenAndWhere(listing)}</span>
          {isOpen ? <span className="mt-0.5 block text-sm text-foreground/80">{listingWanted(listing)}</span> : null}
        </span>
        {count > 0 && !isOpen && !listing.isHistorical ? (
          <span className="mt-0.5 shrink-0 rounded-full bg-brand-orange px-2.5 py-0.5 text-[13px] font-semibold text-brand-orange-foreground">
            {count} új<span className="sr-only"> jelentkező</span>
          </span>
        ) : null}
        <ChevronDown className={`mt-0.5 h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180 text-brand-ink" : "text-muted-foreground"}`} aria-hidden="true" />
      </button>
      {!isOpen ? null : listing.isHistorical ? (
        <div className="grid grid-cols-3 gap-2 px-3.5 pb-3.5 sm:flex sm:px-5">
          <button type="button" disabled={actionsDisabled} onClick={() => setConfirmDeleteId(listing.id)} className={actionButton}>
            <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
            Törlés
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 px-3.5 pb-3.5 sm:flex sm:px-5">
          <button type="button" onClick={() => void shareListing(listing)} className={actionButton}>
            <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
            Megosztás
          </button>
          <button type="button" disabled={actionsDisabled} onClick={() => setEditingListingId(listing.id)} className={actionButton}>
            <PencilLine className="h-[18px] w-[18px]" aria-hidden="true" />
            Szerkesztés
          </button>
          <button type="button" disabled={actionsDisabled} onClick={() => setConfirmArchiveId(listing.id)} className={actionButton}>
            <Archive className="h-[18px] w-[18px]" aria-hidden="true" />
            Lezárás
          </button>
        </div>
      )}
    </div>
    {isOpen ? (
      <div className="border-t border-brand-line px-3.5 pb-4 pt-3.5 sm:px-5">
        {selected.isHistorical ? (
          <p role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
            {selected.isCancelled ? "Ennek a hirdetésnek az eseménye elmaradt." : "Ez a hirdetés lezárt vagy lejárt."} A jelentkezések megmaradnak megtekintésre, de új döntést már nem lehet rögzíteni.
          </p>
        ) : null}
        {!applicantsLoading && !applicantsLoadError && selected.applicants.length > 0 ? (
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <div role="tablist" aria-label="Jelentkezők szűrése" className="flex flex-wrap gap-1.5">
              {([
                ["pending", "Új"],
                ["accepted", "Elfogadott"],
                ["rejected", "Elutasított"],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeApplicantFilter === key}
                  onClick={() => {
                    setPinnedApplicantIds([])
                    setApplicantFilter(key)
                    setApplicantLimit(APPLICANT_PAGE_SIZE)
                  }}
                  className={`h-11 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-ink ${
                    activeApplicantFilter === key
                      ? "bg-brand text-white"
                      : "bg-card text-foreground/80 hover:bg-card/70"
                  }`}
                >
                  {label}
                  {applicantCounts[key] > 0 ? (
                    <>
                      {" · "}
                      <span className={key === "pending" && activeApplicantFilter !== key ? "rounded-full bg-brand-orange px-1.5 font-bold text-brand-orange-foreground" : ""}>{applicantCounts[key]}</span>
                    </>
                  ) : null}
                </button>
              ))}
            </div>
            {!selected.isHistorical ? (
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground/80">
                <input
                  type="checkbox"
                  checked={shareContactOnAccept}
                  onChange={(event) => updateShareContactOnAccept(event.target.checked)}
                  className="h-4 w-4 accent-brand-ink"
                />
                Elfogadáskor az elérhetőségeimet is megosztom
              </label>
            ) : null}
            {selected.applicants.length > 10 ? (
              <input
                type="search"
                value={applicantSearch}
                onChange={(event) => {
                  setApplicantSearch(event.target.value)
                  setApplicantLimit(APPLICANT_PAGE_SIZE)
                }}
                placeholder="Keresés névre"
                aria-label="Jelentkező keresése névre"
                className="ml-auto h-9 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand-ink sm:w-56"
              />
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-col">
          {applicantsLoading ? (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <span className="sr-only">Betöltés…</span>
      {[0, 1].map((index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  ) : applicantsLoadError ? (
    <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
      <p>{applicantsLoadError}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => setListingsRefreshKey((key) => key + 1)}
      >
        Újrapróbálás
      </Button>
    </div>
  ) : visibleApplicants.map((applicant) => (
    <ApplicantCard
      key={applicant.id}
      applicant={applicant}
      data={data}
      view={view}
      team={team}
      listingActions={listingActions}
      profileDialog={profileDialog}
    />
  ))}
        {!applicantsLoading && !applicantsLoadError && filteredApplicants.length > visibleApplicants.length ? (
          <Button
            type="button"
            variant="outline"
            className="mt-3 w-full bg-card"
            onClick={() => setApplicantLimit((limit) => limit + APPLICANT_PAGE_SIZE)}
          >
            További jelentkezők ({filteredApplicants.length - visibleApplicants.length})
          </Button>
        ) : null}
        {!applicantsLoading && !applicantsLoadError && selected.applicants.length > 0 && filteredApplicants.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {normalizedApplicantSearch ? "Nincs találat." : "Ebben a kategóriában nincs jelentkező."}
          </p>
        ) : null}
                        {!applicantsLoading && !applicantsLoadError && selected.applicants.length === 0 && (
  <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
    <p className="text-sm text-muted-foreground">Erre a hirdetésre még nincs jelentkező.</p>
  </div>
)}
        </div>
      </div>
    ) : null}
    </div>
  )
}
