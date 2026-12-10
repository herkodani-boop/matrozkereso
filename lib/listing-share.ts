import { createHash } from "node:crypto"
import { formatListingDays } from "@/lib/listing"
import type { PublicListing } from "@/lib/listing-data"

// A megosztott link képének címe (app/hirdetes/[slug]/kep). A végén a kép tartalmának lenyomata áll: ha a hirdetés
// változik, új a cím, és a Facebook vagy a WhatsApp nem a régi képet mutatja.

// A kép elrendezésének változásakor növelni kell.
const LAYOUT = 1

export function shareImageVersion(listing: PublicListing) {
  const { title, crewNeeded, location, boat } = listing
  const content = JSON.stringify([LAYOUT, title, crewNeeded, formatListingDays(listing), location, boat.imageUrl, boat.focusX, boat.focusY])
  return createHash("sha256").update(content).digest("hex").slice(0, 10)
}

export function shareImagePath(listing: PublicListing) {
  return `${listing.path}/kep?v=${shareImageVersion(listing)}`
}
