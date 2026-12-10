import { NextResponse, type NextRequest } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { apiError, firstRow, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { loadApplicationEmailContext, sendApplicationWithdrawnEmail } from "@/lib/application-emails"
import { markWithdrawalKnown } from "@/lib/attendance-letters"
import { claimEmailQuota } from "@/lib/email-quota"
import { normalizeMatchText } from "@/components/skipper-dashboard/format-utils"

type ListingRow = {
  title: string | null
  location: string | null
  start_date: string | null
  event_id: string | null
  boat_id: string | null
}

// A hirdetés eseménye. A régi hirdetéseknél nincs event_id, ezért azokat a kapitányi felülettel azonos
// módon, cím, helyszín és kezdőnap szerint párosítjuk.
async function findListingEventId(adminClient: SupabaseClient, listing: ListingRow) {
  if (listing.event_id) return String(listing.event_id)
  if (!listing.boat_id || !listing.start_date) return null
  const { data, error } = await adminClient
    .from("boat_events")
    .select("id, title, location")
    .eq("boat_id", listing.boat_id)
    .eq("start_date", listing.start_date)
  if (error) {
    console.error("A hirdetés eseményének lekérdezési hibája lemondáskor:", error)
    return null
  }
  const match = (data ?? []).find(
    (event) =>
      normalizeMatchText(event.title) === normalizeMatchText(listing.title) &&
      normalizeMatchText(event.location) === normalizeMatchText(listing.location),
  )
  return match ? String(match.id) : null
}

// A csapattag "nem jön" választ kap, a hirdetésen át felvett vendég lekerül az eseményről. Visszaadja az eseményt.
async function clearAttendance(adminClient: SupabaseClient, listing: ListingRow, userId: string) {
  const eventId = await findListingEventId(adminClient, listing)
  if (!eventId) return null
  const { data: membership } = await adminClient
    .from("boat_team_members")
    .select("id")
    .eq("boat_id", listing.boat_id)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle()
  const attendance = adminClient.from("boat_event_attendees")
  const { error } = membership
    ? await attendance.update({ status: "declined" }).eq("event_id", eventId).eq("user_id", userId)
    : await attendance.delete().eq("event_id", eventId).eq("user_id", userId)
  if (error) console.error("Esemény-részvétel törlési hiba lemondáskor:", error)
  return eventId
}

// A jelentkező visszavonja a jelentkezését, vagy az elfogadása után lemondja a részvételt.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A visszavonáshoz be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const applicationId = readUuid(body?.applicationId)
  if (!applicationId) return apiError("Érvénytelen kérés.", 400)

  const { data: application, error: applicationError } = await adminClient
    .from("applications")
    .select("id, status, ad:ads(title, location, start_date, event_id, boat_id)")
    .eq("id", applicationId)
    .eq("user_id", user.id)
    .maybeSingle()
  if (applicationError) {
    console.error("Jelentkezés lekérdezési hiba visszavonáskor:", applicationError)
    return apiError("A jelentkezést nem sikerült betölteni.", 500)
  }
  if (!application) return apiError("A jelentkezés nem található. Frissítsd az oldalt.", 404)
  if (application.status === "rejected") return apiError("Erről a jelentkezésről a kapitány már döntött.", 409)

  const accepted = application.status === "accepted"
  // A levél adatai a jelentkezésből jönnek, ezért a törlés előtt kell betölteni őket.
  const context = accepted ? await loadApplicationEmailContext(adminClient, applicationId) : null

  const { data: deleted, error: deleteError } = await adminClient
    .from("applications")
    .delete()
    .eq("id", applicationId)
    .eq("user_id", user.id)
    .eq("status", application.status)
    .select("id")
    .maybeSingle()
  if (deleteError) {
    console.error("Jelentkezés visszavonási hiba:", deleteError)
    return apiError("A jelentkezést nem sikerült visszavonni.", 500)
  }
  if (!deleted) return apiError("A jelentkezés állapota időközben megváltozott. Frissítsd az oldalt.", 409)

  let captainNotified = false
  if (accepted) {
    const listing = firstRow(application.ad as ListingRow | ListingRow[] | null)
    const eventId = listing ? await clearAttendance(adminClient, listing, user.id) : null
    if (context?.captain.email && (await claimEmailQuota(adminClient, user.id, "application-update"))) {
      captainNotified = await sendApplicationWithdrawnEmail({
        email: context.captain.email,
        captainName: context.captain.name,
        applicantName: context.applicant.name,
        listingTitle: context.listingTitle,
      })
    }
    if (eventId && captainNotified) await markWithdrawalKnown(adminClient, eventId, user.id)
  }

  return NextResponse.json({ ok: true, captainNotified })
}
