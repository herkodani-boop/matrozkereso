import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { saveEventAnswer, type AnswerStatus } from "@/lib/event-answer"

// Lemondásnál a kapitány levele fél perccel a válasz után megy ki.
export const maxDuration = 60

const STATUSES: AnswerStatus[] = ["confirmed", "declined", "unset"]

// A bejelentkezett felhasználó válasza egy eseményre.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A válasz mentéséhez be kell jelentkezned.")
  if (auth.response) return auth.response

  const body = await readJsonBody(request)
  const eventId = readUuid(body?.eventId)
  const status = STATUSES.find((value) => value === body?.status)
  if (!eventId || !status) return apiError("Érvénytelen esemény vagy részvételi válasz.", 400)

  const result = await saveEventAnswer(auth.context.adminClient, auth.context.user.id, eventId, status)
  return result.ok ? NextResponse.json({ ok: true, status, told: result.told }) : apiError(result.error, result.status)
}
