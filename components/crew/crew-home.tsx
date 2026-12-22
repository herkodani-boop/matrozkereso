"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Check } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { useCaptainBoats } from "@/components/captain-boats-provider"
import { LoadingFrame } from "@/components/loading-frame"
import { NextEventSkeleton, SURFACE_TONE, SkeletonCard, SkeletonListCard } from "@/components/loading-shapes"
import { Skeleton } from "@/components/ui/skeleton"
import { getTodayKey, formatLongDate } from "@/components/captain-home/use-captain-home-data"
import { rememberHomeKind, useHomeKind } from "@/lib/home-kind"
import type { Level } from "@/lib/profile-completion"
import { useInvitations, useProfile } from "./crew-data"
import { CrewOverview, crewSummary, useCrewOverviewData } from "./crew-overview"
import { InvitationCard, PendingJoins, ProfileBanner, capitalize, primaryButton, secondaryButton, weekday } from "./crew-ui"
import { OpenListings } from "./open-listings"
import { OwnBoatCard } from "./own-boat-card"

// Az új matróz köszöntése és az ajánlott helyek a profilban megadott szintje szerint: kezdőnek a kezdőbarát helyek,
// haladónak és profinak elöl a tapasztaltaknak szólók (lib/open-listings).
function newcomerSummary(level: Level | null) {
  return level === "kezdo"
    ? "Még nem vagy egy hajón sem. Nézz körül a szabad helyek között, sok kapitány kezdőket is szívesen visz."
    : "Még nem vagy egy hajón sem. Nézz körül a szabad helyek között, és jelentkezz egy rövid üzenettel."
}

function newcomerListings(level: Level | null) {
  if (level === "kezdo") return { title: "Kezdőknek ajánlott szabad helyek", subtitle: "Ahol a kapitány jelezte, hogy kezdőt is szívesen visz." }
  if (level) return { title: "Neked való szabad helyek", subtitle: "Elöl a tapasztalt vitorlázóknak szóló hirdetések, utánuk a kezdőbarátok." }
  return { title: "Friss szabad helyek", subtitle: "A legújabb hirdetések." }
}

// A hajó nélküli bejelentkezett felhasználó kezdőlapja: ez egyben a "Vitorlázásaim" nézet.
export function CrewHome() {
  const { user } = useAuth()
  const { firstName } = useCaptainBoats()
  const userId = user?.id ?? null
  // Meghívó elfogadása után újratöltjük a csapatokat és az eseményeket.
  const [refreshKey, setRefreshKey] = useState(0)
  const data = useCrewOverviewData(userId, refreshKey)
  const invitations = useInvitations(userId)
  const profile = useProfile(userId)
  const gaps = profile.gaps
  const level = gaps?.experience ?? null
  const invitation = invitations.invitations[0] ?? null
  const ready = !data.loading
  const waitingForCaptain = invitations.requests.length > 0
  const isNew = ready && data.empty && !invitation && !waitingForCaptain
  // A következő betöltéskor a váz már ennek a nézetnek az alakját veszi fel (lib/home-kind.ts).
  useEffect(() => {
    if (ready) rememberHomeKind(isNew ? "newcomer" : "crew")
  }, [ready, isNew])

  return (
    <div className="flex-1 bg-secondary/60">
      <main className="mx-auto flex max-w-6xl flex-col gap-7 px-4 py-6 sm:gap-8 sm:px-6 sm:py-8">
        <ProfileBanner gaps={gaps} />

        {invitation ? (
          <InvitationCard
            key={invitation.token}
            invitation={invitation}
            moreCount={invitations.invitations.length - 1}
            onDone={(accepted) => {
              invitations.remove(invitation.token)
              if (accepted) setRefreshKey((key) => key + 1)
            }}
          />
        ) : (
          <CrewGreeting
            firstName={firstName}
            summary={!ready || !profile.loaded ? null : isNew ? newcomerSummary(level) : crewSummary(data) || (waitingForCaptain ? "A kérésed a kapitánynál van. Amint jóváhagyja, levelet kapsz." : data.failed ? "Most nem sikerült mindent betölteni, próbáld újra egy kicsit később." : "Most nincs teendőd.")}
          />
        )}

        <PendingJoins requests={invitations.requests} />

        {!ready ? (
          <CrewBodySkeleton />
        ) : isNew ? (
          <>
            <CrewGettingStarted profileDone={gaps !== null && !gaps.name && !gaps.phone && !gaps.level} />
            {/* A szint ismeretében töltünk, hogy ne villanjon fel előbb az összes hirdetés. */}
            {profile.loaded ? <OpenListings {...newcomerListings(level)} level={level} withRoleFilter /> : null}
          </>
        ) : (
          <>
            {data.empty ? null : (
              <section aria-labelledby="crew-mine" className="flex flex-col gap-3.5">
                <div>
                  <h2 id="crew-mine" className="text-xl font-bold tracking-tight">Vitorlázásaim</h2>
                  <p className="text-sm text-muted-foreground">Ahova mész, ahol csapattag vagy, és ahova jelentkeztél.</p>
                </div>
                <CrewOverview data={data} userId={userId} mode="full" />
              </section>
            )}
            {profile.loaded ? (
              <OpenListings
                title={data.crew.teams.length > 0 ? "Más hajók keresnek legénységet" : "Még több szabad hely"}
                subtitle={level ? "A tapasztalatodhoz illő hirdetések, amelyekre még nem jelentkeztél." : "Olyan hirdetések, amelyekre még nem jelentkeztél."}
                level={level}
              />
            ) : null}
            {/* Akinek már van csapata vagy jelentkezése, annak a lap alján: elöl a saját vitorlázásai maradnak. */}
            <OwnBoatCard />
          </>
        )}
      </main>
    </div>
  )
}

// A hajó nélküli matróz kezdőlapjának váza, a böngészőben utoljára látott alak szerint (lib/home-kind.ts): az új matróznak
// az Első lépések és az „Így jutsz fel egy hajóra” kártya, az aktívnak a „Vitorlázásaim” blokk (következő vitorlázás és
// a további események). A közös kezdőlap-váz (components/home-skeleton.tsx) is ezt használja.
export function CrewBodySkeleton() {
  const kind = useHomeKind()
  if (kind === "newcomer") {
    return (
      <LoadingFrame className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          {/* Első lépések: az első sor kész (csak cím), a másodikban leírás és gomb. */}
          <SkeletonCard>
            <div className="flex h-[53px] items-center justify-between gap-3 border-b border-border/70 px-5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="flex items-center gap-4 border-b border-border/70 px-5 py-4">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-40" />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-[999_1_240px] flex-col gap-2">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
              <Skeleton className="h-11 w-36 rounded-lg" />
            </div>
          </SkeletonCard>
          <SkeletonCard className="flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <Skeleton className="h-5 w-36" />
            </div>
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/5" />
            </div>
            <Skeleton className="h-11 w-44 rounded-lg" />
          </SkeletonCard>
        </div>
        <SkeletonCard>
          <div className="flex h-[53px] items-center border-b border-border/70 px-5">
            <Skeleton className="h-4 w-44" />
          </div>
          <div className="flex flex-col gap-4 p-5">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex gap-3">
                <Skeleton className="size-7 shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        </SkeletonCard>
      </LoadingFrame>
    )
  }
  return (
    <LoadingFrame className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-2">
        <Skeleton className={`h-6 w-40 ${SURFACE_TONE}`} />
        <Skeleton className={`h-4 w-72 max-w-full ${SURFACE_TONE}`} />
      </div>
      <div className="flex flex-col gap-6">
        <NextEventSkeleton />
        <SkeletonListCard rows={2} button={false} />
      </div>
    </LoadingFrame>
  )
}

function CrewGreeting({ firstName, summary }: { firstName: string | null; summary: string | null }) {
  const todayKey = getTodayKey()
  return (
    <section aria-labelledby="crew-greeting" className="relative overflow-hidden rounded-2xl text-white">
      <Image src="/hero-balaton.jpg" alt="" fill priority sizes="(max-width: 1200px) 100vw, 1152px" className="object-cover object-[28%_82%] sm:object-[center_80%]" />
      <div className="relative flex min-h-[160px] flex-col justify-end bg-gradient-to-t from-[rgba(10,47,66,0.9)] to-[rgba(10,47,66,0.72)] p-6 sm:p-8">
        <p className="text-sm font-medium text-white/80">{`${capitalize(weekday(todayKey))}, ${formatLongDate(todayKey)}`}</p>
        <h1 id="crew-greeting" className="mt-1 text-3xl font-bold leading-tight tracking-tight sm:text-[34px]">
          {firstName ? `Szia, ${firstName}!` : "Üdv a fedélzeten!"}
        </h1>
        {summary ? <p className="mt-2 max-w-2xl text-white/90">{summary}</p> : <Skeleton className="mt-3 h-4 w-72 bg-white/20" />}
      </div>
    </section>
  )
}

// Új matróznak: két lépés, és hogy hogyan jut fel egy hajóra (jelentkezés ≠ csapattagság).
function CrewGettingStarted({ profileDone }: { profileDone: boolean }) {
  const steps = [
    { done: profileDone, title: "Töltsd ki a profilodat", text: "Név, tapasztalat, telefonszám. A számodat a kapitány csak akkor kapja meg, ha elfogad.", href: "/profil", action: "Profilom" },
    { done: false, title: "Jelentkezz egy szabad helyre", text: "Egy rövid üzenet elég. Ha elfogadnak, megkapod a kapitány elérhetőségét.", href: "/bongeszes", action: "Szabad helyek" },
  ]
  const nextIndex = steps.findIndex((step) => !step.done)
  const flow = [
    { title: "Jelentkezel egy alkalomra", text: "Versenyre, túrára, hajószerelésre." },
    { title: "A kapitány elfogad", text: "Erre az egy alkalomra; egyeztettek a részletekről." },
    { title: "Meghív a csapatába", text: "Ha összeszoktatok. Innentől látod a hajó összes eseményét." },
  ]

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col gap-5">
        <section aria-labelledby="crew-steps" className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
            <h2 id="crew-steps" className="text-base font-semibold">Első lépések</h2>
            <span className="text-sm text-muted-foreground">{steps.filter((step) => step.done).length} / {steps.length} kész</span>
          </div>
          <ol>
            {steps.map((step, index) => (
              <li key={step.title} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border/70 px-5 py-4 last:border-b-0">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    step.done ? "bg-brand-soft text-brand-ink" : index === nextIndex ? "bg-brand text-white" : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {step.done ? <Check className="h-5 w-5" aria-hidden="true" /> : index + 1}
                  <span className="sr-only">{step.done ? "Kész" : `${index + 1}. lépés`}</span>
                </span>
                <div className="min-w-0 flex-[999_1_240px]">
                  <p className={`font-semibold ${step.done ? "text-muted-foreground" : ""}`}>{step.title}</p>
                  {!step.done ? <p className="mt-0.5 text-sm text-muted-foreground">{step.text}</p> : null}
                </div>
                {!step.done ? (
                  <Link href={step.href} className={index === nextIndex ? primaryButton : secondaryButton}>{step.action}</Link>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
        <OwnBoatCard />
      </div>

      <aside aria-labelledby="crew-flow" className="overflow-hidden rounded-2xl border border-border bg-card">
        <h2 id="crew-flow" className="border-b border-border/70 px-5 py-4 text-base font-semibold">Így jutsz fel egy hajóra</h2>
        <ol className="flex flex-col gap-4 p-5">
          {flow.map((item, index) => (
            <li key={item.title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-ink">{index + 1}</span>
              <span>
                <span className="block font-semibold">{item.title}</span>
                <span className="block text-sm text-muted-foreground">{item.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  )
}
