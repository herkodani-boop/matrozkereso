import { Suspense } from "react"
import { RequireAuth } from "@/components/require-auth"
import { SkipperDashboard } from "@/components/skipper-dashboard"

export default function KapitanyDashboardPage() {
  return (
    <RequireAuth>
      {/* A megnyitandó fül vagy esemény a címből jön, ehhez kell a Suspense. */}
      <Suspense fallback={null}>
        <SkipperDashboard />
      </Suspense>
    </RequireAuth>
  )
}
