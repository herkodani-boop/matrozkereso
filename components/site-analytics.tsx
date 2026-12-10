"use client"

import { Analytics } from "@vercel/analytics/next"

// A látogatottságmérés csak az oldal útvonalát kapja meg. A lekérdezési részben meghívó- és megerősítő
// azonosítók is lehetnek (?token=, ?token_hash=), a levelekből és a meghívó linkről nyíló oldalaknál pedig maga az
// útvonal az azonosító. Ezeket nem küldjük tovább.
export function cleanAnalyticsUrl(url: string) {
  return url.split(/[?#]/)[0].replace(/\/(valasz|levelek|csatlakozas|jelentkezes)\/[^/]+/, "/$1")
}

export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: cleanAnalyticsUrl(event.url) })} />
}
