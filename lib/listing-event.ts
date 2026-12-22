import type { SupabaseClient } from "@supabase/supabase-js"
import { normalizeMatchText } from "@/components/skipper-dashboard/format-utils"

export type ListingEventRow = {
  title: string | null
  location: string | null
  start_date: string | null
  event_id: string | null
  boat_id: string | null
}

// A hirdetés eseménye. A régi hirdetéseknél nincs event_id, ezért azokat a kapitányi felülettel azonos
// módon, cím, helyszín és kezdőnap szerint párosítjuk.
export async function findListingEventId(adminClient: SupabaseClient, listing: ListingEventRow) {
  if (listing.event_id) return String(listing.event_id)
  if (!listing.boat_id || !listing.start_date) return null
  const { data, error } = await adminClient
    .from("boat_events")
    .select("id, title, location")
    .eq("boat_id", listing.boat_id)
    .eq("start_date", listing.start_date)
  if (error) {
    console.error("A hirdetés eseményének lekérdezési hibája:", error)
    return null
  }
  const match = (data ?? []).find(
    (event) =>
      normalizeMatchText(event.title) === normalizeMatchText(listing.title) &&
      normalizeMatchText(event.location) === normalizeMatchText(listing.location),
  )
  return match ? String(match.id) : null
}
