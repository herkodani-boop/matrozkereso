import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { loadApplicantRecords } from "@/lib/applicants"

// Egy hirdetés jelentkezői a kapitánynak. Az elérhetőség csak az elfogadottaknál van benne (lib/applicants.ts).
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A jelentkezők megtekintéséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const listingId = readUuid((await readJsonBody(request))?.listingId)
  if (!listingId) return apiError("Érvénytelen kérés.", 400)

  const { data: listing, error } = await adminClient.from("ads").select("id").eq("id", listingId).eq("user_id", user.id).maybeSingle()
  if (error) {
    console.error("Hirdetés lekérdezési hiba a jelentkezők betöltésekor:", error)
    return apiError("A jelentkezőket nem sikerült betölteni.", 500)
  }
  if (!listing) return apiError("Nincs jogosultságod ehhez a hirdetéshez.", 403)

  try {
    return NextResponse.json({ applicants: await loadApplicantRecords(adminClient, listingId) })
  } catch (loadError) {
    console.error("Jelentkezők lekérdezési hiba:", loadError)
    return apiError("A jelentkezőket nem sikerült betölteni.", 500)
  }
}
