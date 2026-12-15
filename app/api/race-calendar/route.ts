import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/api-request"
import { fixRaceLocations } from "@/lib/race-calendar"
import { BUNDLED_RACE_CALENDARS, fetchRaceCalendar, isPlausible, loadSavedRaceCalendar } from "@/lib/race-calendar-store"

// A szövetség oldalát évenként legfeljebb naponta egyszer kérjük le.
const REVALIDATE_SECONDS = 60 * 60 * 24

export async function GET(request: NextRequest) {
  const currentYear = new Date().getFullYear()
  const year = Number(request.nextUrl.searchParams.get("year") ?? currentYear + 1)

  if (!Number.isInteger(year) || year < currentYear || year > currentYear + 1) {
    return NextResponse.json({ error: "Csak az idei és a jövő évi versenynaptár kérhető le." }, { status: 400 })
  }

  // Az élő naptárt és a napi futás mentett példányát egyszerre kérjük (lib/race-calendar-store.ts). Ha a hunsail.hu nem
  // érhető el, vagy gyanúsan kevés versenyt hoz, a mentettet adjuk, ha az sincs, a beépítettet.
  const adminClient = createAdminClient()
  const [live, saved] = await Promise.all([
    fetchRaceCalendar(year, { next: { revalidate: REVALIDATE_SECONDS } }).catch((error: unknown) => {
      console.error(`Versenynaptár lekérése nem sikerült (${year}):`, error)
      return null
    }),
    adminClient
      ? loadSavedRaceCalendar(adminClient, year).catch((error: unknown) => {
          console.error(`A mentett versenynaptár nem olvasható (${year}):`, error)
          return null
        })
      : null,
  ])
  const fallback = saved ?? BUNDLED_RACE_CALENDARS[year] ?? null

  if (live && isPlausible(live, fallback)) return NextResponse.json({ year, source: "live", races: live })
  if (fallback) return NextResponse.json({ year, source: "snapshot", fetchedAt: fallback.fetchedAt, races: fixRaceLocations(fallback.races) })
  return NextResponse.json({ error: "A versenynaptár most nem érhető el." }, { status: 502 })
}
