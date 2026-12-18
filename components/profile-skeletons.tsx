import { LoadingFrame } from "@/components/loading-frame"
import { SkeletonCard } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"

function FieldSkeleton() {
  return (
    <div className="flex flex-col gap-1.5">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-11 w-full rounded-lg" />
    </div>
  )
}

// A Profil szerkesztése oldal váza (app/profil/page.tsx): Vissza gomb, kártya valódi címmel, profilkép és mezők.
export function ProfilePageSkeleton() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-4 h-10" aria-hidden="true" />
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Profil szerkesztése</h1>
          <p className="mt-1 text-sm text-muted-foreground">Itt módosíthatod az adataidat, vagy törölheted a fiókodat.</p>
        </header>
        <LoadingFrame className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <Skeleton className="size-20 shrink-0 rounded-full" />
            <Skeleton className="h-11 w-36 rounded-lg" />
          </div>
          <FieldSkeleton />
          <FieldSkeleton />
          <FieldSkeleton />
          <Skeleton className="h-11 w-44 rounded-lg" />
        </LoadingFrame>
      </section>
    </main>
  )
}

// A "Még pár adat, és kész" oldal váza (app/profil-kiegeszitese/page.tsx).
export function CompleteProfileSkeleton() {
  return (
    <main className="flex-1 bg-secondary/60">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6 sm:py-10">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight">Még pár adat, és kész</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            Ezek kellenek a regisztrációhoz, ugyanúgy, mint az e-mail-címes regisztrációnál.
          </p>
        </div>
        <LoadingFrame className="flex flex-col gap-5">
          <SkeletonCard className="flex items-center gap-3.5 p-4">
            <Skeleton className="size-12 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3.5 w-3/5" />
            </div>
          </SkeletonCard>
          <FieldSkeleton />
          <FieldSkeleton />
          <FieldSkeleton />
          <Skeleton className="h-12 w-full rounded-lg" />
        </LoadingFrame>
      </div>
    </main>
  )
}
