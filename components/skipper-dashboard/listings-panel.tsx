"use client"

import { Anchor, Plus, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ListingView } from "@/components/skipper-dashboard/use-listing-view"
import type { Modals } from "@/components/skipper-dashboard/use-modals"
import type { TeamActions } from "@/components/skipper-dashboard/use-team-actions"
import type { ListingActions } from "@/components/skipper-dashboard/use-listing-actions"
import type { ProfileDialogState } from "@/components/skipper-dashboard/use-profile-dialog"
import { ListingItem } from "@/components/skipper-dashboard/listing-item"

export function ListingsPanel({
  data,
  view,
  modals,
  team,
  listingActions,
  profileDialog,
}: {
  data: DashboardData
  view: ListingView
  modals: Modals
  team: TeamActions
  listingActions: ListingActions
  profileDialog: ProfileDialogState
}) {
  const {
    activeDashboardTab,
    listings,
    setSelectedId,
    loadingListings,
    listingsLoadError,
    pendingCountsError,
    setListingsRefreshKey,
  } = data
  const { showPreviousListings, setShowPreviousListings, selected, previousListingsCount, displayedListings } = view
  const { openModal } = modals

  return (
    <div
      id="dashboard-panel-listings"
      role="tabpanel"
      aria-labelledby="dashboard-tab-listings"
      hidden={activeDashboardTab !== "listings"}
    >
      <section className="mb-10" aria-labelledby="active-listings">
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-brand-line bg-brand-soft px-5 py-3">
          <h2 id="active-listings" className="text-base font-semibold text-brand-ink">
            Hirdetéseim <span className="font-normal text-muted-foreground">· {listings.filter((listing) => listing.isActive && !listing.isHistorical).length}</span>
          </h2>
          <Button
            type="button"
            className="h-10 bg-brand! font-semibold text-white! hover:bg-brand/90!"
            onClick={() => openModal("listing")}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Hirdetés feladása
          </Button>
        </div>
        <div>
        {pendingCountsError ? (
          <div role="alert" className="m-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
            <span>{pendingCountsError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7"
              onClick={() => setListingsRefreshKey((key) => key + 1)}
            >
              Újrapróbálás
            </Button>
          </div>
        ) : null}
        <div>
          <div className={loadingListings || listingsLoadError || displayedListings.length === 0 ? "flex flex-col gap-3 p-3" : "flex flex-col"}>
          {loadingListings ? (
            <>
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4">
                  <Skeleton className="h-5 w-3/4" />
                  <div className="mt-3 flex gap-4">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-3.5 w-20" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Skeleton className="h-5 w-16 rounded-md" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </div>
                </div>
              ))}
            </>
          ) : listingsLoadError ? (
            <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
              <p>{listingsLoadError}</p>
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
          ) : listings.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center">
              <Anchor className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">Még nincs hirdetésed</p>
                <p className="mt-1 text-sm text-muted-foreground">Add fel első szabad helyed, hogy elérhető legyen a vitorlázók számára.</p>
              </div>
            </div>
          ) : displayedListings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
              Most nincs nyitott hirdetésed. A korábbiakat lent találod.
            </div>
          ) : (
            displayedListings.map((listing) => (
              <ListingItem
                key={listing.id}
                listing={listing}
                data={data}
                view={view}
                team={team}
                listingActions={listingActions}
                profileDialog={profileDialog}
              />
            ))
          )}
          </div>
          {previousListingsCount > 0 ? (
            <button
              type="button"
              aria-expanded={showPreviousListings}
              onClick={() => {
                if (showPreviousListings && selected.isHistorical) {
                  setSelectedId("")
                }
                setShowPreviousListings((previous) => !previous)
              }}
              className="flex min-h-12 w-full items-center justify-between border-t border-border bg-secondary/30 px-5 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary/50"
            >
              <span>Korábbi hirdetések ({previousListingsCount})</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${showPreviousListings ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        </div>
        </div>
      </section>
    </div>
  )
}
