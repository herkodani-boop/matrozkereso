import type { MetadataRoute } from "next"
import { getAppBaseUrl } from "@/lib/email-html"

// Csak az éles oldal kerülhet a keresőkbe; a teszt (Vercel Preview) és a helyi változat nem.
// A bejelentkezéshez kötött oldalakat élesben sem érdemes feltérképezni.
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } }
  }

  const baseUrl = getAppBaseUrl()
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/auth/",
        "/profil",
        "/kapitany-dashboard",
        "/csapataim",
        "/vitorlazasaim",
        "/accept-team-invite",
        "/valasz/",
        "/levelek/",
        "/reset-password",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
