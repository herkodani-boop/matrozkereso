"use client"

import { Anchor, CalendarDays, Users } from "lucide-react"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ListingView } from "@/components/skipper-dashboard/use-listing-view"
import type { JoinRequestsState } from "@/components/skipper-dashboard/use-join-requests"

export function DashboardTabs({
  data,
  view,
  requests,
}: {
  data: DashboardData
  view: ListingView
  requests: JoinRequestsState
}) {
  const { activeDashboardTab, setActiveDashboardTab } = data
  const { totalPendingCount } = view
  const { joinRequests } = requests

  return (
    <div
      role="tablist"
      aria-label="Kapitányi dashboard"
      onKeyDown={(event) => {
        const tabs = ["team", "events", "listings"] as const
        const currentIndex = tabs.indexOf(activeDashboardTab)
        const nextIndex = event.key === "ArrowRight"
          ? (currentIndex + 1) % tabs.length
          : event.key === "ArrowLeft"
            ? (currentIndex - 1 + tabs.length) % tabs.length
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? tabs.length - 1
                : -1

        if (nextIndex < 0) return

        event.preventDefault()
        const nextTab = tabs[nextIndex]
        setActiveDashboardTab(nextTab)
        document.getElementById(`dashboard-tab-${nextTab}`)?.focus()
      }}
      className="mb-6 grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/70 p-1"
    >
      <button
        id="dashboard-tab-team"
        type="button"
        role="tab"
        aria-selected={activeDashboardTab === "team"}
        aria-controls="dashboard-panel-team"
        tabIndex={activeDashboardTab === "team" ? 0 : -1}
        onClick={() => setActiveDashboardTab("team")}
        className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${activeDashboardTab === "team" ? "bg-card font-semibold text-brand-ink shadow-[0_1px_3px_rgba(14,63,87,0.15),inset_0_-4px_0_0_var(--color-brand)]" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
      >
        <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Csapat</span>
        {joinRequests.length > 0 ? (
          <span
            className="rounded-full bg-brand-orange px-1.5 text-[11px] font-semibold leading-5 text-brand-orange-foreground"
            aria-label={`${joinRequests.length} csatlakozási kérés`}
          >
            {joinRequests.length > 9 ? "9+" : joinRequests.length}
          </span>
        ) : null}
      </button>
      <button
        id="dashboard-tab-events"
        type="button"
        role="tab"
        aria-selected={activeDashboardTab === "events"}
        aria-controls="dashboard-panel-events"
        tabIndex={activeDashboardTab === "events" ? 0 : -1}
        onClick={() => setActiveDashboardTab("events")}
        className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${activeDashboardTab === "events" ? "bg-card font-semibold text-brand-ink shadow-[0_1px_3px_rgba(14,63,87,0.15),inset_0_-4px_0_0_var(--color-brand)]" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
      >
        <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Események</span>
      </button>
      <button
        id="dashboard-tab-listings"
        type="button"
        role="tab"
        aria-selected={activeDashboardTab === "listings"}
        aria-controls="dashboard-panel-listings"
        tabIndex={activeDashboardTab === "listings" ? 0 : -1}
        onClick={() => setActiveDashboardTab("listings")}
        className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${activeDashboardTab === "listings" ? "bg-card font-semibold text-brand-ink shadow-[0_1px_3px_rgba(14,63,87,0.15),inset_0_-4px_0_0_var(--color-brand)]" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
      >
        <Anchor className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Hirdetések</span>
        {totalPendingCount > 0 ? (
          <span
            className="rounded-full bg-brand-orange px-1.5 text-[11px] font-semibold leading-5 text-brand-orange-foreground"
            aria-label={`${totalPendingCount} új jelentkező`}
          >
            {totalPendingCount > 9 ? "9+" : totalPendingCount}
          </span>
        ) : null}
      </button>
    </div>
  )
}
