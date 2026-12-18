import { LoadingFrame } from "@/components/loading-frame"
import { ListingRowSkeleton } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"

// A hirdetéslista váza: címke-sor és öt hirdetés-sor (components/browse-boats.tsx). Szűrőváltáskor is ez látszik,
// ezért nincs késleltetve (a keret nélkül használja a BrowseBoats).
export function BrowseListSkeleton() {
  return (
    <>
      <Skeleton className="mb-2 h-3 w-28" />
      <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:gap-3 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent xl:grid-cols-2 min-[112.5rem]:grid-cols-3">
        {[0, 1, 2, 3, 4].map((index) => (
          <ListingRowSkeleton key={index} />
        ))}
      </div>
    </>
  )
}

// A Szabad helyek oldal váza (app/bongeszes/loading.tsx): ugyanaz a keret, mint a BrowseBoats-é, valódi címmel.
export function BrowsePageSkeleton() {
  return (
    <section className="mx-auto w-full max-w-6xl pb-14 lg:grid lg:max-w-[1240px] lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-6 lg:pt-10 min-[112.5rem]:max-w-[1640px] min-[112.5rem]:grid-cols-[300px_minmax(0,1fr)]">
      <aside aria-hidden="true" className="hidden flex-col gap-5 rounded-2xl border border-border bg-card p-5 lg:flex">
        <h2 className="text-lg font-bold text-foreground">Szűrés</h2>
        <LoadingFrame className="flex flex-col gap-5">
          <Skeleton className="h-11 w-full rounded-xl" />
          {[0, 1, 2].map((group) => (
            <div key={group} className="flex flex-col gap-2.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full rounded-lg" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ))}
        </LoadingFrame>
      </aside>

      <div className="min-w-0">
        <div className="px-4 pt-5 sm:px-6 lg:px-0 lg:pt-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground lg:text-[32px]">
            Szabad helyek<span className="hidden lg:inline"> a fedélzeten</span>
          </h1>
          <div className="mt-0.5 flex h-5 items-center lg:mt-1 lg:h-[22px]">
            <Skeleton className="h-3.5 w-40" />
          </div>
        </div>

        <LoadingFrame className="lg:hidden">
          <div className="flex gap-2 px-4 py-2.5 sm:px-6">
            <Skeleton className="h-11 flex-1 rounded-xl" />
            <Skeleton className="h-11 w-24 shrink-0 rounded-xl" />
          </div>
          <div className="flex gap-2 overflow-hidden px-4 pt-1 pb-3 sm:px-6">
            {[80, 96, 112, 96].map((width, index) => (
              <Skeleton key={index} className="h-10 shrink-0 rounded-full" style={{ width }} />
            ))}
          </div>
        </LoadingFrame>

        <div className="flex flex-col gap-5 px-4 pt-1 sm:px-6 lg:px-0 lg:pt-6">
          <LoadingFrame label="Hirdetések betöltése…">
            <BrowseListSkeleton />
          </LoadingFrame>
        </div>
      </div>
    </section>
  )
}
