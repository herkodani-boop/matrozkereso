"use client"

import { CaptainBodySkeleton } from "@/components/captain-home/captain-home"
import { CrewBodySkeleton } from "@/components/crew/crew-home"
import { LoadingFrame } from "@/components/loading-frame"
import { SURFACE_TONE } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"
import { useHomeKind } from "@/lib/home-kind"

// A bejelentkezett kezdőlap váza: ezt mutatja a HomeContent, amíg kiderül, ki van bejelentkezve és van-e hajója, és
// a törzse a kapitányi és a matrózi kezdőlap saját betöltő ága is. A hero és a törzs magassága a valódi nézetekével
// egyezik, így a váz cseréje nem mozdítja meg a lapot. Az alakot a böngésző utoljára látott nézete adja.
// A hero magassága telefonon a valódi köszöntő szövegéhez igazodik (a szöveg és a gombok keskenyen törnek: 390 px-en a
// kapitányi kb. 310, a matrózi 190 px), asztali gépen a min-h-értékekhez (200 és 160 px).
const HERO_HEIGHT = {
  captain: "h-[300px] min-[480px]:h-[240px] sm:h-[200px]",
  crew: "h-[190px] sm:h-[160px]",
  newcomer: "h-[190px] sm:h-[160px]",
} as const

export function HomeSkeleton() {
  const kind = useHomeKind()
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 bg-secondary/60">
        <main className="mx-auto flex max-w-6xl flex-col gap-7 px-4 py-6 sm:gap-8 sm:px-6 sm:py-8">
          <LoadingFrame>
            <Skeleton className={`${HERO_HEIGHT[kind]} w-full rounded-2xl ${SURFACE_TONE}`} />
          </LoadingFrame>
          {kind === "captain" ? (
            <section className="flex flex-col gap-3.5" aria-labelledby="home-skeleton-boat">
              <h2 id="home-skeleton-boat" className="text-xl font-bold tracking-tight">A hajóm</h2>
              <CaptainBodySkeleton />
            </section>
          ) : (
            <CrewBodySkeleton />
          )}
        </main>
      </div>
    </div>
  )
}
