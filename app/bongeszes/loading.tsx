import { BrowsePageSkeleton } from "@/components/browse/browse-skeleton"
import { SiteFooter } from "@/components/site-footer"

// Oldalváltáskor (például az alsó menüsor Szabad helyek gombjára) a szerver válaszáig ezt mutatja.
// A főoldalnak szándékosan nincs ilyen: ott a vendég tartalom a HTML-ben van, JavaScript nélkül is látszik, a váz
// pedig streamelve érkezne, és a tartalom a csere előtt rejtett maradna.
export default function Loading() {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <main className="flex-1">
        <BrowsePageSkeleton />
      </main>
      <SiteFooter />
    </div>
  )
}
