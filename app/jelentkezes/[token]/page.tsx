import type { Metadata } from "next"
import { WithdrawByLetter } from "@/components/listing/withdraw-by-letter"
import { SiteFooter } from "@/components/site-footer"
import { createAdminClient } from "@/lib/api-request"
import { loadListing, loadOtherListings } from "@/lib/listing-data"
import { readApplicationToken } from "@/lib/mail-links"

// A jelentkező levelének „Így nem tudok menni” gombja nyitja meg, belépés nélkül. Az oldal címe maga a személyes link,
// ezért külső oldalnak sem adjuk át hivatkozóként. A megnyitás még nem vonja vissza a jelentkezést.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Jelentkezésem | Matrózkereső", robots: { index: false, follow: false }, referrer: "no-referrer" }

async function load(token: string) {
  const adminClient = createAdminClient()
  const applicationId = readApplicationToken(token)
  if (!adminClient || !applicationId) return null
  const { data, error } = await adminClient.from("applications").select("ad_id, status").eq("id", applicationId).maybeSingle()
  if (error) throw error
  const listing = data ? await loadListing(adminClient, String(data.ad_id)) : null
  const status = data?.status === "accepted" || data?.status === "rejected" ? data.status : "pending"
  return { application: data ? { status, listing } : null, others: await loadOtherListings(adminClient, listing?.id ?? null, 3) }
}

export default async function JelentkezesPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const loaded = await load(token)
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col bg-secondary/60">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-7">
        <WithdrawByLetter token={token} validLink={loaded !== null} application={loaded?.application ?? null} others={loaded?.others ?? []} />
      </main>
      <SiteFooter />
    </div>
  )
}
