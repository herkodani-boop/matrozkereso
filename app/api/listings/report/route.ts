import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { MAX_REPORT_DETAILS, readReportType } from "@/lib/listing-report"
import { notifyOperatorOfReport } from "@/lib/report-notice"

// Szabálytalan hirdetés bejelentése. Mentés után az üzemeltető levelet kap, hogy 24 órán belül elbírálhassa.
// Egy hirdetést mindenki egyszer jelenthet; a sajátját nem.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A bejelentéshez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const listingId = readUuid(body?.listingId)
  const reason = readReportType(body?.reason)
  if (!listingId || !reason) return apiError("Válassz egy okot.", 400)
  const details = typeof body?.details === "string" ? body.details.trim().slice(0, MAX_REPORT_DETAILS) : ""

  const { data: ad, error: loadError } = await adminClient.from("ads").select("id, user_id").eq("id", listingId).eq("is_deleted", false).maybeSingle()
  if (loadError) {
    console.error("Bejelentés: hirdetés lekérdezési hiba:", loadError)
    return apiError("A bejelentést nem sikerült elküldeni. Próbáld újra.", 500)
  }
  if (!ad) return apiError("Ez a hirdetés már nem található.", 404)
  if (ad.user_id === user.id) return apiError("A saját hirdetésedet nem jelentheted be.", 400)

  const { data: saved, error: saveError } = await adminClient
    .from("ad_reports")
    .insert({ ad_id: listingId, user_id: user.id, report_type: reason, extra_text: details || null })
    .select("id")
    .single()
  if (saveError?.code === "23505") return apiError("Ezt a hirdetést már bejelentetted.", 409, "ALREADY_REPORTED")
  if (saveError || !saved) {
    console.error("Bejelentés mentési hiba:", saveError)
    return apiError("A bejelentést nem sikerült elküldeni. Próbáld újra.", 500)
  }

  after(() => notifyOperatorOfReport(adminClient, String(saved.id)))
  return NextResponse.json({ ok: true })
}
