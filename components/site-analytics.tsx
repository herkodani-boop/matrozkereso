"use client"

import { Analytics } from "@vercel/analytics/next"

// A látogatottságmérés csak az oldal útvonalát kapja meg. A lekérdezési részben meghívó- és megerősítő
// azonosítók is lehetnek (?token=, ?token_hash=), ezeket nem küldjük tovább.
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: event.url.split(/[?#]/)[0] })} />
}
