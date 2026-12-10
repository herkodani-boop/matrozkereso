import type { MetadataRoute } from "next"
import { createAdminClient } from "@/lib/api-request"
import { getAppBaseUrl } from "@/lib/email-html"
import { loadSitemapListings } from "@/lib/listing-data"

// Óránként frissül, így az új hirdetések hamar bekerülnek.
export const revalidate = 3600

// A nyilvános, bejelentkezés nélkül is látható oldalak.
const PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "yearly" }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/bongeszes", priority: 0.9, changeFrequency: "daily" },
  { path: "/sugo", priority: 0.5, changeFrequency: "weekly" },
  { path: "/aszf", priority: 0.2, changeFrequency: "yearly" },
  { path: "/adatkezelesi-tajekoztato", priority: 0.2, changeFrequency: "yearly" },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppBaseUrl()
  const adminClient = createAdminClient()
  const listings = adminClient ? await loadSitemapListings(adminClient) : []
  return [
    ...PAGES.map((page) => ({
      url: `${baseUrl}${page.path === "/" ? "" : page.path}`,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })),
    ...listings.map((listing) => ({
      url: `${baseUrl}${listing.path}`,
      lastModified: listing.lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ]
}
