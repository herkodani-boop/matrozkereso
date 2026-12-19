"use client"

import { LoadingFrame } from "@/components/loading-frame"
import { SURFACE_TONE, SkeletonCard } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"
import { useTeamsShape } from "@/lib/teams-shape"

export const TEAMS_SUBTITLE = "A csapatod naptára, eseményei és tagjai, egy helyen."

// A Csapataim oldal betöltési vázai. Ugyanazt a szerkezetet követik, mint a kész nézet (components/crew/teams-page.tsx),
// hogy a váz cseréjekor semmi ne ugorjon: telefonon a sorrend hajókártya, közelgő események, tagok, naptár; asztali
// gépen a naptár az események alatt van, a tagok jobbra. Az alakot (nincs csapat, egy, több) a böngésző utoljára látott
// nézete adja (lib/teams-shape.ts).

// Egy kártya fejlécsávja, a valódi kártyafejlécek (cím, py-3.5) magasságával.
function HeaderBar({ width }: { width: string }) {
  return (
    <div className="flex h-[53px] items-center border-b border-border/70 px-5">
      <Skeleton className={`h-4 ${width}`} />
    </div>
  )
}

// "Így látják a csapattagjaid…": csak a saját csapatnál.
function OwnBannerSkeleton() {
  return (
    <SkeletonCard className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <Skeleton className="size-5 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-[999_1_320px] flex-col gap-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/5 sm:w-full" />
        <Skeleton className="h-4 w-full sm:hidden" />
        <Skeleton className="h-4 w-2/5 sm:hidden" />
      </div>
      <Skeleton className="h-11 w-52 rounded-lg" />
    </SkeletonCard>
  )
}

// A hajókártya: kép bal oldalt, a név, a jelvény és a mutatók vagy a kapitány sora jobbra.
function TeamHeroSkeleton({ own }: { own: boolean }) {
  return (
    <SkeletonCard className="flex flex-wrap">
      <Skeleton className={`min-h-[200px] min-w-0 flex-[1_1_300px] rounded-none ${SURFACE_TONE}`} />
      <div className="flex min-w-0 flex-[999_1_440px] flex-col gap-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-7 w-44 rounded-full" />
        </div>
        {own ? (
          <div className="flex flex-wrap gap-2.5">
            <Skeleton className="h-[69px] min-w-0 flex-[1_1_140px] rounded-xl" />
            <Skeleton className="h-[69px] min-w-0 flex-[1_1_140px] rounded-xl" />
            <Skeleton className="h-[69px] min-w-0 flex-[1_1_140px] rounded-xl" />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3 rounded-xl bg-secondary px-3.5 py-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-[999_1_180px] flex-col gap-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
              <Skeleton className="h-10 w-[135px] rounded-lg" />
            </div>
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          </>
        )}
      </div>
    </SkeletonCard>
  )
}

// A "Közelgő események" lista: fejléc, hónapsáv, sorok (dátumdoboz, cím, helyszín, jelenlét, gombok).
// A saját csapatnál soronként egy "Kezelés" gomb van, másnál a két válaszgomb.
function UpcomingSkeleton({ rows = 3, single = false }: { rows?: number; single?: boolean }) {
  return (
    <SkeletonCard>
      <HeaderBar width="w-40" />
      <div className="flex h-9 items-center border-b border-border/70 bg-secondary/50 px-5">
        <Skeleton className="h-3 w-24" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border/70 px-5 py-4 last:border-b-0">
          <Skeleton className="h-[56px] w-[60px] shrink-0 rounded-lg" />
          <div className="flex min-w-0 flex-[999_1_220px] flex-col gap-2">
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-6 w-2/5" />
          </div>
          <div className="flex shrink-0 gap-2">
            <Skeleton className="h-11 w-24 rounded-lg" />
            {single ? null : <Skeleton className="h-11 w-28 rounded-lg" />}
          </div>
        </div>
      ))}
    </SkeletonCard>
  )
}

// A "Csapat · N fő" kártya: sorok (kör, név, poszt, elérhetőség gomb) és a láblécsor.
function MembersSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <SkeletonCard>
      <HeaderBar width="w-28" />
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 border-b border-border/70 px-5 py-3 last:border-b-0">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="size-10 shrink-0 rounded-lg" />
        </div>
      ))}
      <div className="flex flex-col gap-1.5 border-t border-border/70 bg-secondary/40 px-5 py-3">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-3/5" />
      </div>
    </SkeletonCard>
  )
}

// A naptár (TeamCalendar): hónapléptető, hétnapos sáv, alatta lapos napok (telefonon 44 px-es sorok, számmal; asztali
// gépen keretes cellák).
function CalendarSkeleton() {
  return (
    <SkeletonCard>
      <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <Skeleton className="mx-1.5 h-5 w-28" />
          <Skeleton className="h-10 w-10 rounded-lg" />
        </div>
        <Skeleton className="hidden h-4 w-28 sm:block" />
      </div>
      <div className="grid grid-cols-7 border-b border-border/70 bg-secondary/50">
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} className="flex h-8 items-center px-2.5 max-sm:justify-center">
            <Skeleton className="h-2.5 w-5" />
          </span>
        ))}
      </div>
      <div className="hidden grid-cols-7 sm:grid">
        {Array.from({ length: 35 }, (_, index) => (
          <div key={index} className={`min-h-[100px] border-border/70 p-1.5 ${index % 7 !== 6 ? "border-r" : ""} ${index < 28 ? "border-b" : ""}`}>
            <Skeleton className="size-[26px] rounded-full" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 px-1.5 pb-2.5 sm:hidden">
        {Array.from({ length: 35 }, (_, index) => (
          <div key={index} className="flex h-11 items-center justify-center">
            <Skeleton className="h-3.5 w-4" />
          </div>
        ))}
      </div>
    </SkeletonCard>
  )
}

// "Még nem vagy csapattag": középre igazított kártya, három lépés és egy gomb.
function NoTeamsSkeleton() {
  return (
    <SkeletonCard className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-6 py-10">
      <Skeleton className="size-14 rounded-2xl" />
      <div className="flex w-full flex-col items-center gap-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <div className="flex w-full flex-col gap-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ))}
      </div>
      <Skeleton className="h-11 w-52 rounded-lg" />
    </SkeletonCard>
  )
}

// A csapatválasztó fülek helye (TeamTabs), ha a böngésző szerint több csapata van.
export function TeamsTabsSkeleton() {
  return (
    <div aria-hidden="true" className="flex max-w-full gap-2 overflow-hidden pb-1">
      <Skeleton className="h-11 w-24 shrink-0 rounded-full" />
      <Skeleton className="h-11 w-36 shrink-0 rounded-full" />
      <Skeleton className="h-11 w-36 shrink-0 rounded-full" />
    </div>
  )
}

export function TeamsBodySkeleton() {
  const { count, own } = useTeamsShape()
  if (count === "none") {
    return (
      <LoadingFrame className="flex flex-col gap-6">
        <NoTeamsSkeleton />
      </LoadingFrame>
    )
  }
  if (count === "many") {
    return (
      <LoadingFrame className="flex min-w-0 flex-col gap-6">
        <UpcomingSkeleton />
        <CalendarSkeleton />
      </LoadingFrame>
    )
  }
  return (
    <LoadingFrame className="flex flex-col gap-6">
      {own ? <OwnBannerSkeleton /> : null}
      <TeamHeroSkeleton own={own} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          <UpcomingSkeleton single={own} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <MembersSkeleton />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <CalendarSkeleton />
        </div>
      </div>
    </LoadingFrame>
  )
}

// A RequireAuth és a Suspense ezt mutatja, amíg a bejelentkezés kiderül: ugyanaz a keret és cím, mint a kész oldalon.
export function TeamsPageSkeleton() {
  const { count } = useTeamsShape()
  return (
    <div className="flex-1 bg-secondary/60">
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Csapataim</h1>
            <p className="mt-1 text-muted-foreground">{TEAMS_SUBTITLE}</p>
          </div>
          {count === "many" ? <TeamsTabsSkeleton /> : null}
        </div>
        <TeamsBodySkeleton />
      </main>
    </div>
  )
}
