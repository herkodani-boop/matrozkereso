import { after, NextResponse, type NextRequest } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { isAdVisibleByDate } from "@/lib/ad-visibility"
import { apiError, findOwnBoat, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { budapestDateKey } from "@/lib/event-format"
import { scheduleListingLetters } from "@/lib/listing-letters"
import { sendUrgentLetters, sendUrgentPushes } from "@/lib/team-letters"
import { selectAll, selectByIds } from "@/lib/team-mail-data"

// A jelentkezők levele fél perccel a törlés után megy ki.
export const maxDuration = 60

const SIGN_IN = "A hajó törléséhez be kell jelentkezned."
const NOT_FOUND = "Ez a hajó nem található a hajóid között. Lehet, hogy már törölted."

// Mi tűnik el a hajóval; a megerősítő ablak sorolja fel.
async function countBelongings(adminClient: SupabaseClient, boatId: string) {
  const todayKey = budapestDateKey()
  const head = { count: "exact", head: true } as const
  const [members, events, ads] = await Promise.all([
    adminClient.from("boat_team_members").select("id", head).eq("boat_id", boatId).eq("status", "active"),
    adminClient
      .from("boat_events")
      .select("id", head)
      .eq("boat_id", boatId)
      .eq("is_deleted", false)
      .or(`end_date.gte.${todayKey},and(end_date.is.null,start_date.gte.${todayKey})`),
    selectAll<{ id: string; is_active: boolean; commitment: string | null; start_date: string | null; end_date: string | null }>((from, to) =>
      adminClient.from("ads").select("id, is_active, commitment, start_date, end_date").eq("boat_id", boatId).eq("is_deleted", false).order("id").range(from, to)),
  ])
  const error = members.error ?? events.error
  if (error) throw error
  const applications = await selectByIds<{ id: string }>(ads.map((ad) => ad.id), (chunk, from, to) =>
    adminClient.from("applications").select("id").in("ad_id", chunk).in("status", ["pending", "accepted"]).order("id").range(from, to))
  return {
    members: members.count ?? 0,
    events: events.count ?? 0,
    listings: ads.filter((ad) => ad.is_active && isAdVisibleByDate(ad)).length,
    applications: applications.length,
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireUser(request, SIGN_IN)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const boatId = readUuid(request.nextUrl.searchParams.get("boatId"))
  if (!boatId) return apiError("Érvénytelen kérés.", 400)
  try {
    if (!(await findOwnBoat(adminClient, boatId, user.id))) return apiError(NOT_FOUND, 404)
    return NextResponse.json(await countBelongings(adminClient, boatId))
  } catch (error) {
    console.error("Hajótörlés, az összesítés hibája:", error)
    return apiError("Most nem sikerült összeszámolni, mi tartozik a hajóhoz.", 500)
  }
}

// A hajó elrejtése a csapatával, eseményeivel és hirdetéseivel (owner-delete-boat-migration.sql). A sorok és a kép
// megmaradnak, hogy az admin visszaállíthassa; végleg a fióktörlés törli őket.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, SIGN_IN)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const boatId = readUuid((await readJsonBody(request))?.boatId)
  if (!boatId) return apiError("Érvénytelen kérés.", 400)

  const { data: deleted, error } = await adminClient.rpc("owner_soft_delete_boat", { p_boat_id: boatId, p_owner_id: user.id })
  if (error) {
    console.error("Hajótörlési hiba:", error)
    return apiError("A hajót most nem sikerült törölni. Próbáld újra.", 500)
  }
  if (deleted !== true) return apiError(NOT_FOUND, 404)

  // A hajó már törölve van: ha egy levél elakad, azt az esti futás pótolja, a kapitánynak nem hiba.
  const applicants = await scheduleListingLetters(adminClient, boatId)
  after(() => sendUrgentPushes(adminClient, boatId, user.id))
  after(() => sendUrgentLetters(adminClient, boatId, user.id).catch((letterError: unknown) => {
    console.error("Hajótörlés, a csapat sürgős levele nem ment el:", letterError)
  }))
  return NextResponse.json({ ok: true, applicants })
}
