import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

// A betöltési vázak közös darabjai. A lapok háttere sokszor bg-secondary/60, amin a halvány sáv alig látszana,
// ezért a sávok kártyában állnak (ahogy a valódi tartalom is), a nagy felületek pedig kicsit sötétebb árnyalatot kapnak.
export const SURFACE_TONE = "bg-muted-foreground/18"

export function SkeletonCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("overflow-hidden rounded-2xl border border-border bg-card", className)}>{children}</div>
}

// Mint az "Első lépések", "Teendők" kártyák: fejlécsáv, alatta sorok (kör + két sor szöveg + gomb).
export function SkeletonListCard({ rows = 2, button = true }: { rows?: number; button?: boolean }) {
  return (
    <SkeletonCard>
      <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-20" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border/70 px-5 py-4 last:border-b-0">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-[999_1_240px] flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
          {button ? <Skeleton className="h-11 w-28 rounded-lg" /> : null}
        </div>
      ))}
    </SkeletonCard>
  )
}

// A "Következő esemény" / "Következő vitorlázásod" kártya váza (kapitányi és matrózi kezdőlap, Vitorlázásaim). A
// szerkezete a valódiét követi: címsor és jelvény, dátumdoboz a címmel (keskeny telefonon a cím alá tör), az időjárás-panel,
// a jelenléti sor a gombbal (keskenyen ez is tör). Telefonon 420-570 px magas, a szélességtől függően, mint a valódi.
export function NextEventSkeleton() {
  return (
    <SkeletonCard className="p-5">
      <div className="mb-4 flex h-7 items-center justify-between gap-3">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-7 w-20 rounded-full" />
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <Skeleton className="h-[77px] w-[72px] shrink-0 rounded-xl" />
        <div className="flex min-w-0 flex-[999_1_240px] flex-col gap-2.5">
          <Skeleton className="h-[30px] w-4/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      </div>
      <Skeleton className="mt-4 h-[145px] rounded-xl" />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-2">
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-4 w-36" />
        </div>
        <Skeleton className="h-11 w-36 rounded-lg" />
      </div>
    </SkeletonCard>
  )
}

// Kártya a "Szabad helyek" blokkban (components/crew/open-listings.tsx): kép, két sor szöveg, címkék.
export function ListingCardSkeleton() {
  return (
    <SkeletonCard className="rounded-xl">
      <Skeleton className="h-[140px] rounded-none" />
      <div className="flex flex-col gap-2 px-4 pb-4 pt-3.5">
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-3.5 w-3/5" />
        <div className="mt-1 flex gap-1.5">
          <Skeleton className="h-6 w-16 rounded-md" />
          <Skeleton className="h-6 w-20 rounded-md" />
        </div>
      </div>
    </SkeletonCard>
  )
}

// Sor a Szabad helyek listájában (components/browse-boats.tsx).
export function ListingRowSkeleton() {
  return (
    <div className="flex gap-3 p-3 lg:rounded-2xl lg:border lg:border-border lg:bg-card">
      <Skeleton className="size-[60px] shrink-0 rounded-xl min-[380px]:size-[72px] lg:size-24" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3 w-3/5" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    </div>
  )
}
