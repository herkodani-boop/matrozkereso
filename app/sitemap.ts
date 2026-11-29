import type { MetadataRoute } from "next"
import { getAppBaseUrl } from "@/lib/email-html"

// A nyilvános, bejelentkezés nélkül is látható oldalak.
const PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "yearly" }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/bongeszes", priority: 0.9, changeFrequency: "daily" },
  { path: "/sugo", priority: 0.5, changeFrequency: "weekly" },
  { path: "/aszf", priority: 0.2, changeFrequency: "yearly" },
  { path: "/adatkezelesi-tajekoztato", priority: 0.2, changeFrequency: "yearly" },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getAppBaseUrl()
  return PAGES.map((page) => ({
    url: `${baseUrl}${page.path === "/" ? "" : page.path}`,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }))
}
