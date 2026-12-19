import { LoadingFrame } from "@/components/loading-frame"
import { SURFACE_TONE, SkeletonCard } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"

// A kapitányi vezérlőpult váza: a hajó kártyája (bannerkép a névvel, alatta a mutatók), a háromfüles sáv és az első lista. A fejléc valódi szöveg.
function DashboardHeading() {
  return (
    <div className="mb-5">
      <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Kapitányi Vezérlőpult</h1>
      <p className="mt-1 text-sm text-muted-foreground">Kezeld a hajóidat, hirdetéseidet és a beérkező jelentkezőket egy helyen.</p>
    </div>
  )
}

// A <main> belseje: ezt mutatja a vezérlőpult is, amíg a hajó adatai töltődnek.
export function DashboardBodySkeleton() {
  return (
    <>
      <DashboardHeading />
      <LoadingFrame className="flex flex-col gap-6">
        <SkeletonCard className="shadow-sm">
          <Skeleton className={`aspect-[3/1] min-h-44 w-full rounded-none ${SURFACE_TONE}`} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-44" />
          </div>
        </SkeletonCard>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1">
          <Skeleton className="h-[52px] rounded-lg sm:h-10" />
          <Skeleton className="h-[52px] rounded-lg sm:h-10" />
          <Skeleton className="h-[52px] rounded-lg sm:h-10" />
        </div>
        <SkeletonCard className="flex flex-col gap-3 p-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="rounded-xl border border-border bg-card p-4">
              <Skeleton className="h-5 w-3/4" />
              <div className="mt-3 flex gap-4">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-20" />
              </div>
            </div>
          ))}
        </SkeletonCard>
      </LoadingFrame>
    </>
  )
}

// A RequireAuth és a Suspense ezt mutatja, amíg a bejelentkezés kiderül: ugyanaz a keret, mint a kész oldalon.
export function DashboardPageSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-secondary/40">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <DashboardBodySkeleton />
      </main>
    </div>
  )
}
