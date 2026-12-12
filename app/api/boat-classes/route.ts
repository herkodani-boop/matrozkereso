import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/api-request"
import { collectBoatClasses } from "@/lib/boat-classes"
import { BUNDLED_RACE_CALENDARS, loadSavedRaceCalendar } from "@/lib/race-calendar-store"

// Hajótípus-javaslatok a hajó felvételéhez: az idei és a jövő évi versenynaptár hajóosztályai. A napi futás mentett
// példányából dolgozik (ha még nincs, a beépítettből), a hunsail.hu-t nem kéri le. Az osztályok ritkán változnak, ezért a
// válasz egy napig gyorsítótárazható.
export async function GET() {
  const currentYear = new Date().getFullYear()
  const adminClient = createAdminClient()
  const calendars = await Promise.all(
    [currentYear, currentYear + 1].map(async (year) => {
      const saved = adminClient
        ? await loadSavedRaceCalendar(adminClient, year).catch((error: unknown) => {
            console.error(`A mentett versenynaptár nem olvasható (${year}):`, error)
            return null
          })
        : null
      return saved ?? BUNDLED_RACE_CALENDARS[year] ?? null
    }),
  )
  const classes = collectBoatClasses(calendars.flatMap((calendar) => calendar?.races ?? []))
  return NextResponse.json({ classes }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400" } })
}
