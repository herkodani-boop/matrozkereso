import { LoadingFrame } from "@/components/loading-frame"
import { SkeletonCard } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"

// A kapitányi vezérlőpult váza: a hajó összegző kártyája, a fülsor és az első lista. A fejléc valódi szöveg.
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
        <SkeletonCard className="flex flex-wrap items-center gap-5 p-5">
          <Skeleton className="h-24 w-32 shrink-0 rounded-xl" />
          <div className="flex min-w-0 flex-[999_1_220px] flex-col gap-2.5">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/5" />
          </div>
          <Skeleton className="h-11 w-32 rounded-lg" />
        </SkeletonCard>
        <div className="flex gap-2 overflow-hidden">
          <Skeleton className="h-11 w-28 shrink-0 rounded-lg" />
          <Skeleton className="h-11 w-28 shrink-0 rounded-lg" />
          <Skeleton className="h-11 w-28 shrink-0 rounded-lg" />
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
