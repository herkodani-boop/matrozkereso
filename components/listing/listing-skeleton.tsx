import { LoadingFrame } from "@/components/loading-frame"
import { SURFACE_TONE, SkeletonCard } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"

function FactRows({ className }: { className?: string }) {
  return (
    <div className={className}>
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-center gap-3 py-3.5">
          <Skeleton className="size-5 shrink-0 rounded-md" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ))}
    </div>
  )
}

// A hirdetés oldal váza (app/hirdetes/[slug]/loading.tsx): ugyanaz a keret és elrendezés, mint a ListingView-é,
// a gépes nézetben a jobb oldali jelentkezés-kártyával, telefonon az alul tapadó gombsávval.
export function ListingPageSkeleton() {
  return (
    <div className="flex flex-1 flex-col bg-background lg:bg-secondary/60">
      <div className="mx-auto w-full max-w-2xl px-3 lg:max-w-6xl lg:px-5 lg:pt-3">
        <div className="flex h-11 items-center pl-1">
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      <LoadingFrame label="Hirdetés betöltése…" className="flex flex-1 flex-col">
        <main className="mx-auto w-full max-w-2xl flex-1 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start lg:gap-8 lg:px-6 lg:pt-2 lg:pb-8">
          <article className="flex min-w-0 flex-col gap-5 pb-6 lg:gap-0 lg:overflow-hidden lg:rounded-[20px] lg:border lg:border-border lg:bg-card lg:pb-0">
            <Skeleton className={`h-[210px] w-full rounded-none sm:h-[280px] lg:h-80 ${SURFACE_TONE}`} />
            <div className="flex flex-col gap-5 px-5 lg:px-8 lg:pb-8 lg:pt-7">
              <div className="flex flex-col gap-2.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-8 w-4/5 lg:h-10" />
                <Skeleton className="h-5 w-1/2" />
              </div>
              <SkeletonCard className="px-4 py-1 lg:hidden">
                <FactRows />
              </SkeletonCard>
              <div className="flex flex-col gap-3 lg:mt-7 lg:border-t lg:border-border/70 lg:pt-7">
                <Skeleton className="h-5 w-36" />
                <div className="flex flex-wrap gap-2">
                  <Skeleton className="h-9 w-24 rounded-full" />
                  <Skeleton className="h-9 w-28 rounded-full" />
                  <Skeleton className="h-9 w-20 rounded-full" />
                </div>
              </div>
              <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-4 lg:mt-7 lg:rounded-none lg:border-t lg:border-border/70 lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-7">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <Skeleton className="h-5 w-40" />
                </div>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            </div>
          </article>

          <aside aria-hidden="true" className="hidden flex-col gap-4.5 rounded-[20px] border border-border bg-card px-5.5 pb-5 pt-2 lg:flex">
            <FactRows />
            <Skeleton className="h-12 w-full rounded-lg" />
            <div className="flex flex-col gap-3 border-t border-border/70 pt-4">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </aside>
        </main>

        <div className="sticky bottom-(--bottom-inset) z-30 border-t border-border bg-background shadow-[0_0.5rem_0_var(--background)] px-4 pb-3 pt-3 sm:pb-5 lg:hidden">
          <div className="mx-auto max-w-2xl">
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        </div>
      </LoadingFrame>
    </div>
  )
}
