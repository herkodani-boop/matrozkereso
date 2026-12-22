"use client"

import { useEffect } from "react"
import { useAuth } from "@/components/auth-provider"
import { useCaptainBoats } from "@/components/captain-boats-provider"
import { CaptainHome } from "@/components/captain-home/captain-home"
import { CrewHome } from "@/components/crew/crew-home"
import { GuestHome } from "@/components/guest-home"
import { HomeSkeleton } from "@/components/home-skeleton"
import { TermsChangeNotice } from "@/components/terms-change-notice"
import { rememberHomeKind } from "@/lib/home-kind"
import type { OpenListing } from "@/lib/open-listings"

// Akinek hajója van, a kapitányi kezdőlapot kapja; a bejelentkezett matróz a saját vitorlázásait,
// a vendég a bemutatkozó oldalt.
// guest: a szerver nem talált bejelentkezést (app/page.tsx). Ilyenkor a vendég oldal rögtön látszik, a keresők és a
// JavaScript nélküli böngészők is ezt kapják; ha mégis van bejelentkezés, a böngésző átvált.
export function HomeContent({ guest }: { guest?: { listings: OpenListing[] } }) {
  const { status: authStatus, user } = useAuth()
  const { status: boatsStatus, boats, ownerId } = useCaptainBoats()

  // Amíg nem tudjuk, van-e hajója, a közös vázat mutatjuk, hogy ne villanjon fel a rossz változat.
  const resolved = authStatus === "ready" && (!user || (boatsStatus === "ready" && ownerId === user.id))
  // A következő betöltéskor a váz már ennek a nézetnek az alakját veszi fel (lib/home-kind.ts). A hajó nélküli matróz
  // nézetének alakját (új vagy aktív) a CrewHome jegyzi meg, mert az az adataiból derül ki.
  const hasBoat = boats.length > 0
  useEffect(() => {
    if (resolved && user && hasBoat) rememberHomeKind("captain")
  }, [resolved, user, hasBoat])

  if (guest && (authStatus === "loading" || !user)) return <GuestHome listings={guest.listings} />
  // A csík már a váz fölött is ott van, hogy a betöltés végén ne tolja lejjebb a lapot.
  if (!resolved) {
    return (
      <div className="flex flex-1 flex-col">
        <TermsChangeNotice />
        <HomeSkeleton />
      </div>
    )
  }

  if (!user) return <GuestHome />

  return (
    // Oszlopként, hogy a kezdőlap szürke háttere rövid tartalomnál is a láblécig érjen.
    <div className="flex flex-1 flex-col">
      <TermsChangeNotice />
      {boats.length > 0 ? <CaptainHome /> : <CrewHome />}
    </div>
  )
}
