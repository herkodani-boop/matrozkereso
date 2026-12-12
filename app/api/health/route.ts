import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/api-request"
import { loadDailyJobHealth } from "@/lib/daily-job"

export const dynamic = "force-dynamic"

// A reggeli ellenőrzés (.github/workflows/reggeli-ellenorzes.yml) kérdezi: lefutott-e tegnap este a napi futás. Csak
// ennyit árul el, részleteket nem. Ha nem futott le, 503-at ad, és a GitHub levélben szól.
export async function GET() {
  const headers = { "Cache-Control": "no-store" }
  const adminClient = createAdminClient()
  if (!adminClient) return NextResponse.json({ ok: false, reason: "config" }, { status: 503, headers })
  try {
    const health = await loadDailyJobHealth(adminClient)
    return NextResponse.json(health, { status: health.ok ? 200 : 503, headers })
  } catch (error) {
    console.error("Állapotlekérdezés hiba:", error)
    return NextResponse.json({ ok: false, reason: "database" }, { status: 503, headers })
  }
}
