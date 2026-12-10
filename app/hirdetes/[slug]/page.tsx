import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ListingView } from "@/components/listing/listing-view"
import { SiteFooter } from "@/components/site-footer"
import { createAdminClient } from "@/lib/api-request"
import { listingShareDescription, listingShareTitle } from "@/lib/listing"
import { loadListing, loadOtherListings } from "@/lib/listing-data"
import { shareImagePath } from "@/lib/listing-share"

// Egy hirdetés saját oldala: belépés nélkül is megnyílik, ezért csoportokban és üzenetben is megosztható.

export const dynamic = "force-dynamic"

type Props = { params: Promise<{ slug: string }> }

// Ennyi másik hirdetésből válogat az oldal; a saját és a már megpályázott kimarad belőle.
const OTHERS_LOADED = 8

// A cím és az oldal is ezt olvassa; egy kérésen belül csak egyszer kérdezzük le.
const load = cache(async (slug: string) => {
  const adminClient = createAdminClient()
  return adminClient ? loadListing(adminClient, slug) : null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await load((await params).slug).catch(() => null)
  if (!listing) return { title: "Hirdetés | Matrózkereső", robots: { index: false, follow: false } }
  if (listing.state !== "open" && listing.state !== "full") {
    // A keresőkből kikerül; a megosztott link képe az általános marad, hogy ne hívjon lezárt helyre.
    return { title: `${listing.title} | Matrózkereső`, description: "Ez a hirdetés már nem aktuális. Nézd meg, kik keresnek most legénységet.", robots: { index: false, follow: true } }
  }
  const title = listingShareTitle(listing)
  const description = listingShareDescription({ boatName: listing.boat.name, location: listing.location, level: listing.level })
  const image = { url: shareImagePath(listing), width: 1200, height: 630, alt: title }
  return {
    title: `${title} | Matrózkereső`,
    description,
    alternates: { canonical: listing.path },
    openGraph: { type: "website", locale: "hu_HU", siteName: "Matrózkereső", url: listing.path, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  }
}

export default async function HirdetesPage({ params }: Props) {
  const listing = await load((await params).slug)
  if (!listing) notFound()
  const adminClient = createAdminClient()
  const others = adminClient ? await loadOtherListings(adminClient, listing.id, OTHERS_LOADED) : []
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <ListingView key={listing.id} listing={listing} others={others} />
      <SiteFooter />
    </div>
  )
}
