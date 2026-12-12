import { Suspense } from "react"
import type { Metadata } from "next"
import { cookies } from "next/headers"
import { AuthGateModalTrigger } from "@/components/auth-gate-modal-trigger"
import { CaptainBoatsProvider } from "@/components/captain-boats-provider"
import { HomeContent } from "@/components/home-content"
import { SiteFooter } from "@/components/site-footer"
import { createPublicClient } from "@/lib/api-request"
import { loadOpenListings } from "@/lib/open-listings"
import { pageOpenGraph } from "@/lib/share-metadata"

export const metadata: Metadata = {
  title: "Matrózkereső – vitorlás csapatok és szabad helyek a Balatonon",
  alternates: { canonical: "/" },
  openGraph: pageOpenGraph("/"),
}

// A böngésző a bejelentkezést ebben a sütiben tartja (sb-<projekt>-auth-token, hosszabbnál .0, .1 darabokban).
const SESSION_COOKIE = /^sb-[a-z0-9]+-auth-token(\.\d+)?$/

// Bejelentkezés nélkül a szerver a vendég kezdőlapot rajzolja ki a friss szabad helyekkel; így a keresők is látják.
async function loadGuestView() {
  const hasSession = (await cookies()).getAll().some((cookie) => SESSION_COOKIE.test(cookie.name))
  if (hasSession) return undefined
  const client = createPublicClient()
  const listings = client ? await loadOpenListings(client, { userId: null }).catch(() => null) : null
  return { listings: listings ?? [] }
}

export default async function Page() {
  const guest = await loadGuestView()
  return (
    <>
      <Suspense fallback={null}>
        <AuthGateModalTrigger />
      </Suspense>
      <div className="flex min-h-screen flex-col bg-background">
        <CaptainBoatsProvider>
          <HomeContent guest={guest} />
        </CaptainBoatsProvider>
        <SiteFooter />
      </div>
    </>
  )
}
