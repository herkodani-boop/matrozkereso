import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { notifyOperatorOfUserReport } from "@/lib/report-notice"
import { blockUser } from "@/lib/user-blocks"
import { MAX_USER_REPORT_DETAILS, readUserReportContext, readUserReportReason } from "@/lib/user-report"

// Felhasználó bejelentése (jelentkezésből, csapatból vagy hirdetésből). Mentés után az üzemeltető levelet kap.
// Egy embert egyszerre egy elbíráláson lévő bejelentéssel lehet bejelenteni. Kérésre egyúttal le is tiltjuk.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A bejelentéshez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const reportedId = readUuid(body?.userId)
  const reason = readUserReportReason(body?.reason)
  const context = readUserReportContext(body?.context)
  if (!reportedId || !context) return apiError("Hiányzik a bejelentett felhasználó.", 400)
  if (!reason) return apiError("Válassz egy okot.", 400)
  if (reportedId === user.id) return apiError("Saját magadat nem jelentheted be.", 400)
  const listingId = readUuid(body?.listingId)
  const details = typeof body?.details === "string" ? body.details.trim().slice(0, MAX_USER_REPORT_DETAILS) : ""

  const { data: person, error: personError } = await adminClient.from("users").select("id").eq("id", reportedId).maybeSingle()
  if (personError) {
    console.error("Felhasználó-bejelentés: lekérdezési hiba:", personError)
    return apiError("A bejelentést nem sikerült elküldeni. Próbáld újra.", 500)
  }
  if (!person) return apiError("Ez a felhasználó már nem található.", 404)

  const { data: saved, error: saveError } = await adminClient
    .from("user_reports")
    .insert({ reporter_id: user.id, reported_id: reportedId, reason, context, ad_id: listingId, details: details || null })
    .select("id")
    .single()
  if (saveError?.code === "23505") return apiError("Őt már bejelentetted, a bejelentésed elbírálásra vár.", 409, "ALREADY_REPORTED")
  if (saveError || !saved) {
    console.error("Felhasználó-bejelentés mentési hiba:", saveError)
    return apiError("A bejelentést nem sikerült elküldeni. Próbáld újra.", 500)
  }

  let blocked = false
  if (body?.block === true) {
    try {
      await blockUser(adminClient, user.id, reportedId)
      blocked = true
    } catch (error) {
      console.error("Bejelentés melletti letiltás hiba:", error)
    }
  }

  after(() => notifyOperatorOfUserReport(adminClient, String(saved.id)))
  return NextResponse.json({ ok: true, blocked })
}
