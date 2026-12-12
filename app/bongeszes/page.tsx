import { Suspense } from "react"
import type { Metadata } from "next"
import { SiteFooter } from "@/components/site-footer"
import { BrowseBoats } from "@/components/browse-boats"
import { createPublicClient } from "@/lib/api-request"
import { browseResultsKey, loadBrowsePage, readBrowseFilters, type BrowseResults } from "@/lib/browse-listings"
import { pageOpenGraph } from "@/lib/share-metadata"

export const metadata: Metadata = {
  title: "Szabad helyek vitorlás hajókon | Matrózkereső",
  description: "Balatoni vitorlás hajók, amelyek legénységet keresnek versenyre vagy egész szezonra, kezdőknek is. Szűrj posztra és tapasztalatra, és jelentkezz egy rövid üzenettel.",
  alternates: { canonical: "/bongeszes" },
  openGraph: pageOpenGraph("/bongeszes"),
}

type SearchParams = Record<string, string | string[] | undefined>

// Az első lapot a szerver tölti be a vendég szemével: így a keresők és a JavaScript nélküli böngészők is látják a
// hirdetéseket. Ha ez nem sikerül, a böngésző tölti be, ahogy eddig.
async function loadFirstPage(searchParams: SearchParams) {
  const client = createPublicClient()
  if (!client) return undefined
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams)) if (typeof value === "string") params.set(key, value)
  const filters = readBrowseFilters(params)
  try {
    const page = await loadBrowsePage(client, filters, 0, null)
    if (!page.ok) return undefined
    const results: BrowseResults = { listings: page.listings, totalCount: page.totalCount, hasMore: page.hasMore, nextPage: 1 }
    return { key: browseResultsKey(null, filters), results }
  } catch (error) {
    console.error("A Szabad helyek első lapja nem töltődött be a szerveren:", error)
    return undefined
  }
}

export default async function BongeszesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const initial = await loadFirstPage(await searchParams)
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <main className="flex-1">
        <Suspense>
          <BrowseBoats initial={initial} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
