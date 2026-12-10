import type { SupabaseClient } from "@supabase/supabase-js"
import { firstRow } from "@/lib/api-request"
import { howCaptainLearns, scheduleAttendanceLetter, type CaptainTold } from "@/lib/attendance-letters"
import { budapestDateKey } from "@/lib/event-format"
import { isSoon } from "@/lib/team-digest"

// unset: a válasz visszavonása, az esemény újra megválaszolatlan.
export type AnswerStatus = "confirmed" | "declined" | "unset"

type AnswerResult = { ok: true; told: CaptainTold } | { ok: false; status: number; error: string }

// Részvételi válasz mentése. Az oldalról és a levél linkjéről érkező válasz is ezen megy át, így ugyanaz a
// szabály érvényes: a hajó kapitánya vagy aktív csapattagja válaszolhat, és csak el nem múlt eseményre. Ha valaki egy
// közeli eseményt lemond, vagy a lemondása után mégis jön, a kapitány levelet kap (lib/attendance-letters.ts).
export async function saveEventAnswer(adminClient: SupabaseClient, userId: string, eventId: string, status: AnswerStatus): Promise<AnswerResult> {
  const { data: event, error: eventError } = await adminClient
    .from("boat_events")
    .select("id, boat_id, start_date, end_date, boat:boats(user_id, is_deleted)")
    .eq("id", eventId)
    .eq("is_deleted", false)
    .maybeSingle()
  if (eventError) {
    console.error("Válasz: esemény lekérdezési hiba:", eventError)
    return { ok: false, status: 500, error: "Az eseményt nem sikerült betölteni. Próbáld újra." }
  }
  const boat = firstRow(event?.boat as { user_id: string; is_deleted: boolean } | { user_id: string; is_deleted: boolean }[] | null | undefined)
  if (!event || !boat || boat.is_deleted) return { ok: false, status: 404, error: "Ez az esemény már nincs a naptárban." }
  const todayKey = budapestDateKey()
  if (String(event.end_date ?? event.start_date) < todayKey) return { ok: false, status: 409, error: "Ez az esemény már elmúlt." }

  if (boat.user_id !== userId) {
    const { data: membership, error: membershipError } = await adminClient
      .from("boat_team_members")
      .select("id")
      .eq("boat_id", event.boat_id)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle()
    if (membershipError) {
      console.error("Válasz: csapattagság lekérdezési hiba:", membershipError)
      return { ok: false, status: 500, error: "A csapattagságot nem sikerült ellenőrizni. Próbáld újra." }
    }
    if (!membership) return { ok: false, status: 403, error: "Erre az eseményre csak a csapat tagjai válaszolhatnak." }
  }

  const attendees = () => adminClient.from("boat_event_attendees")
  const { data: previous, error: previousError } = await attendees().select("status").eq("event_id", event.id).eq("user_id", userId).maybeSingle()
  if (previousError) console.error("A korábbi válasz lekérdezési hibája:", previousError)

  const { error } = await attendees().upsert({ event_id: event.id, user_id: userId, status }, { onConflict: "event_id,user_id" })
  if (error) {
    console.error("Részvételi válasz mentési hiba:", error)
    return { ok: false, status: 500, error: "A válaszod mentése nem sikerült. Próbáld újra." }
  }

  const wasGoing = previous?.status === "confirmed"
  const isGoing = status === "confirmed"
  if (boat.user_id === userId || wasGoing === isGoing) return { ok: true, told: "site" }
  const soon = isSoon({ startDate: String(event.start_date), endDate: event.end_date }, todayKey)
  if (soon) scheduleAttendanceLetter(adminClient, String(event.boat_id))
  return { ok: true, told: isGoing ? "site" : await howCaptainLearns(adminClient, boat.user_id, soon) }
}
