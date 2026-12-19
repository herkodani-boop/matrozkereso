import { ListingPageSkeleton } from "@/components/listing/listing-skeleton"
import { SiteFooter } from "@/components/site-footer"

// A hirdetés megnyitásakor a szerver válaszáig ezt mutatja (a lista sorára koppintva rögtön új oldal jelenik meg).
export default function Loading() {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <ListingPageSkeleton />
      <SiteFooter />
    </div>
  )
}
