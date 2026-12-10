import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { apiError, readJsonBody } from "@/lib/api-request"
import type { CaptainTold } from "@/lib/attendance-letters"
import { saveEventAnswer } from "@/lib/event-answer"
import { budapestDateKey, givenName } from "@/lib/event-format"
import { createAnswerToken, readAnswerToken } from "@/lib/mail-links"
import type { MailEvent } from "@/lib/team-digest"
import { loadTeams, loadUpcomingEvents } from "@/lib/team-mail-data"

// Lemondásnál a kapitány levele fél perccel a válasz után megy ki.
export const maxDuration = 60

const OTHERS_SHOWN = 2
const GOING_SHOWN = 6

// Válasz a levélben lévő személyes linkről, belépés nélkül. Az aláírt token egyetlen ember egyetlen eseményre
// adott válaszához ad jogot; elérhetőséget nem adunk ki vele, csak keresztneveket. answer nélkül nem ment
// semmit, csak megmutatja az eseményt.
export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return apiError("Hiányzó Supabase konfiguráció.", 500)

  const body = await readJsonBody(request)
  const token = readAnswerToken(typeof body?.token === "string" ? body.token : "")
  const answer = body?.answer === "confirmed" || body?.answer === "declined" ? body.answer : null
  if (!token) return apiError("Ez a link hiányos vagy hibás. Nyisd meg újra a levélből.", 404)
  if (token.expired) return apiError("Ez az esemény már elmúlt.", 410)

  const adminClient = createClient(supabaseUrl, serviceRoleKey)
  try {
    const { data: person, error: personError } = await adminClient
      .from("users")
      .select("id")
      .eq("id", token.userId)
      .eq("is_deleted", false)
      .eq("is_banned", false)
      .maybeSingle()
    if (personError) throw personError
    if (!person) return apiError("Ehhez a linkhez már nem tartozik fiók.", 404)

    let told: CaptainTold = "site"
    if (answer) {
      const result = await saveEventAnswer(adminClient, token.userId, token.eventId, answer)
      if (!result.ok) return apiError(result.error, result.status)
      told = result.told
    }

    const { data: memberships, error: membershipsError } = await adminClient
      .from("boat_team_members")
      .select("boat_id")
      .eq("user_id", token.userId)
      .eq("status", "active")
    if (membershipsError) throw membershipsError
    const boatIds = (memberships ?? []).map((row) => String(row.boat_id))
    const rows = boatIds.length > 0 ? await loadUpcomingEvents(adminClient, budapestDateKey(), boatIds) : []
    const { events, teams, answers } = await loadTeams(adminClient, rows)
    const event = events.find((row) => row.id === token.eventId)
    if (!event) return apiError("Ez az esemény már nincs a naptárban, vagy már nem vagy a csapat tagja.", 404)

    const statusOf = (eventId: string) => {
      const status = answers.get(eventId)?.get(token.userId)
      return status === "confirmed" || status === "declined" ? status : "open"
    }
    const captainId = teams.find((team) => team.boatId === event.boatId)?.captainId ?? ""
    const goingIds = Array.from(answers.get(event.id)?.entries() ?? []).filter(([userId, status]) => status === "confirmed" && userId !== token.userId).map(([userId]) => userId)
    const { data: people, error: peopleError } = await adminClient.from("users").select("id, full_name, avatar_url").in("id", [captainId, ...goingIds].filter(Boolean))
    if (peopleError) throw peopleError
    const byId = new Map((people ?? []).map((row) => [String(row.id), row]))
    const facts = ({ title, type, startDate, endDate, meetingTime, location, boatName }: MailEvent) => ({ title, type, startDate, endDate, meetingTime, location, boatName })

    return NextResponse.json({
      ok: true,
      answer: statusOf(event.id),
      told,
      event: facts(event),
      captainName: givenName(byId.get(captainId)?.full_name) || "A kapitány",
      goingCount: goingIds.length,
      // Elöl a kapitány, utána a többiek.
      going: goingIds
        .sort((first, second) => Number(second === captainId) - Number(first === captainId))
        .slice(0, GOING_SHOWN)
        .map((userId) => ({ name: givenName(byId.get(userId)?.full_name) || "Csapattag", avatarUrl: (byId.get(userId)?.avatar_url as string | null) ?? null })),
      others: events
        .filter((row) => row.id !== event.id && statusOf(row.id) === "open" && teams.find((team) => team.boatId === row.boatId)?.captainId !== token.userId)
        .slice(0, OTHERS_SHOWN)
        .map((row) => ({ token: createAnswerToken(token.userId, row.id, row.endDate ?? row.startDate), event: facts(row) })),
    })
  } catch (error) {
    console.error("Válasz a levélből, hiba:", error)
    return apiError("A válaszodat most nem sikerült elmenteni. Próbáld újra.", 500)
  }
}
