import Link from "next/link"
import { OtherListings } from "@/components/listing/listing-parts"
import { SiteFooter } from "@/components/site-footer"
import { createAdminClient } from "@/lib/api-request"
import { loadOtherListings } from "@/lib/listing-data"

// Törölt hirdetés vagy hibás link. A megosztott linkek sokáig élnek, ezért innen is van tovább.
export default async function ListingNotFound() {
  const adminClient = createAdminClient()
  const others = adminClient ? await loadOtherListings(adminClient, null, 3) : []
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Ez a hirdetés már nem elérhető</h1>
          <p className="text-base text-muted-foreground">A kapitány törölte, vagy hiányos a link.</p>
        </div>
        <OtherListings title="Ők most is keresnek legénységet" listings={others} />
        <Link href="/bongeszes" className="inline-flex h-13 items-center justify-center rounded-lg bg-brand px-4 text-[17px] font-bold text-white transition-colors hover:bg-brand/90">Összes szabad hely</Link>
      </main>
      <SiteFooter />
    </div>
  )
}
