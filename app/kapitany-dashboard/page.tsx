import { Suspense } from "react"
import { RequireAuth } from "@/components/require-auth"
import { SkipperDashboard } from "@/components/skipper-dashboard"
import { DashboardPageSkeleton } from "@/components/skipper-dashboard/dashboard-skeleton"

export default function KapitanyDashboardPage() {
  return (
    <RequireAuth fallback={<DashboardPageSkeleton />}>
      {/* A megnyitandó fül vagy esemény a címből jön, ehhez kell a Suspense. */}
      <Suspense fallback={<DashboardPageSkeleton />}>
        <SkipperDashboard />
      </Suspense>
    </RequireAuth>
  )
}
