import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { apiError } from "@/lib/api-request"
import { isManualRun, mailRoom, runDailyJob } from "@/lib/daily-job"
import { sendListingAlerts } from "@/lib/listing-alerts"
import { budapestHour } from "@/lib/event-format"
import { sendWeeklyReport } from "@/lib/weekly-report"

export const maxDuration = 60
export const dynamic = "force-dynamic"

// A Vercel naponta egyszer, 16 és 17 óra (UTC) között hívja (vercel.json), ami itthon télen 17–18, nyáron
// 18–19 óra. Titok nélkül is biztonságos: csak ebben az idősávban fut, naponta egyszer, és a hívó semmit nem
// befolyásol. Ha van CRON_SECRET, azt is ellenőrizzük. A teszten nincs időzítés: scripts/run-daily-job.mjs.
const WINDOW = { from: 16, until: 22 }

export async function GET(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return apiError("Hiányzó Supabase konfiguráció.", 500)

  const manual = isManualRun(request.headers.get("x-job-key"))
  if (!manual) {
    const secret = process.env.CRON_SECRET
    if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) return apiError("Nincs jogosultság.", 401)
    const hour = budapestHour()
    if (hour < WINDOW.from || hour >= WINDOW.until) return NextResponse.json({ skipped: "outside-window" })
  }

  try {
    // Kézi futásnál a ?heti=1 a heti jelentést is elküldi, akármelyik nap van (scripts/run-daily-job.mjs --heti),
    // a ?heti=csak pedig csak azt: a csapatok nem kapnak levelet, és a napi futás sem számít lefutottnak (--csak-heti).
    const heti = manual ? request.nextUrl.searchParams.get("heti") : null
    // Kézi próba: ?szabadhely=<cím> csak a szabad hely értesítést futtatja, és csak erre a címre küld; a napi futás nem
    // számít lefutottnak, és a küldés ideje sem változik (scripts/run-daily-job.mjs --csak-szabad-hely <cím>).
    const onlyEmail = manual ? request.nextUrl.searchParams.get("szabadhely")?.trim() : null
    if (onlyEmail) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey)
      return NextResponse.json(await sendListingAlerts(adminClient, { room: await mailRoom(adminClient, new Date()), onlyEmail }))
    }
    if (heti === "csak") {
      const { report, text } = await sendWeeklyReport(createClient(supabaseUrl, serviceRoleKey), new Date())
      return NextResponse.json({ ...report, text })
    }
    const result = await runDailyJob(createClient(supabaseUrl, serviceRoleKey), { manual, weekly: heti === "1" ? true : undefined })
    // Kívülről hívva csak annyi látszik, hogy lefutott-e; a részletek a job_runs táblában vannak.
    return NextResponse.json(manual ? result : { ok: true, skipped: "skipped" in result ? result.skipped : undefined })
  } catch (error) {
    console.error("Napi futás hiba:", error)
    return apiError("A napi futás nem sikerült.", 500)
  }
}
