import { after, NextResponse, type NextRequest } from "next/server"
import { requireAdminAccess } from "@/lib/admin-platform"
import { readJsonBody } from "@/lib/api-request"
import { sendMails } from "@/lib/mailer"
import { draftSupportReply } from "@/lib/support-agent"
import { renderSupportReply } from "@/lib/support-mail"
import type { SupportTicketView } from "@/lib/support-types"

export const maxDuration = 60

const DAY_MS = 86_400_000
const MAX_REPLY = 4000

// Az admin oldal Ügyfélszolgálat része: az elmúlt 90 nap jegyei, a visszajelzéssel együtt.
export async function GET() {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient } = access

  const since = new Date(Date.now() - 90 * DAY_MS).toISOString()
  const { data: tickets, error: ticketsError } = await adminClient
    .from("support_tickets")
    .select("id, feedback_id, status, category, urgent, summary, operator_note, draft_reply, sent_reply, agent_log, created_at, decided_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(200)
  if (ticketsError) {
    console.error("Ügyfélszolgálati jegyek lekérdezési hiba:", ticketsError)
    return NextResponse.json({ error: "A jegyeket most nem sikerült betölteni." }, { status: 500 })
  }
  const ids = (tickets ?? []).map((ticket) => ticket.feedback_id as string)
  const { data: feedback, error: feedbackError } = ids.length
    ? await adminClient.from("test_feedback").select("id, message, page_path, user_email, created_at").in("id", ids)
    : { data: [], error: null }
  if (feedbackError) {
    console.error("Visszajelzések lekérdezési hiba:", feedbackError)
    return NextResponse.json({ error: "A jegyeket most nem sikerült betölteni." }, { status: 500 })
  }
  const byId = new Map((feedback ?? []).map((row) => [String(row.id), row]))
  const views: SupportTicketView[] = (tickets ?? []).map((ticket) => {
    const row = byId.get(String(ticket.feedback_id))
    return {
      id: Number(ticket.id),
      status: ticket.status,
      category: ticket.category,
      urgent: Boolean(ticket.urgent),
      summary: ticket.summary,
      operatorNote: ticket.operator_note,
      draftReply: ticket.draft_reply,
      sentReply: ticket.sent_reply,
      agentError: (ticket.agent_log as { error?: string } | null)?.error ?? null,
      createdAt: ticket.created_at,
      decidedAt: ticket.decided_at,
      feedback: row ? { message: String(row.message), pagePath: row.page_path ?? null, email: row.user_email ?? null, createdAt: String(row.created_at) } : null,
    }
  })
  return NextResponse.json({ tickets: views, aiReady: Boolean(process.env.ANTHROPIC_API_KEY) }, { headers: { "Cache-Control": "no-store" } })
}

// Műveletek egy jegyen: send (a válasz elküldése a jóváhagyott, akár átírt szöveggel), close (lezárás válasz nélkül),
// draft (új vázlat kérése Claude-tól).
export async function POST(request: NextRequest) {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient, userId } = access

  const body = await readJsonBody(request)
  const id = Number(body?.id)
  const action = body?.action
  if (!Number.isInteger(id) || !["send", "close", "draft"].includes(String(action))) {
    return NextResponse.json({ error: "Érvénytelen kérés." }, { status: 400 })
  }

  const { data: ticket, error: ticketError } = await adminClient.from("support_tickets").select("id, feedback_id, status").eq("id", id).maybeSingle()
  if (ticketError) {
    console.error("Ügyfélszolgálati jegy lekérdezési hiba:", ticketError)
    return NextResponse.json({ error: "A jegyet most nem sikerült betölteni." }, { status: 500 })
  }
  if (!ticket) return NextResponse.json({ error: "Nincs ilyen jegy." }, { status: 404 })
  if (ticket.status === "sent" || ticket.status === "closed") return NextResponse.json({ error: "Ez a jegy már le van zárva." }, { status: 409 })

  if (action === "draft") {
    if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "Nincs beállítva az ANTHROPIC_API_KEY, ezért Claude most nem tud vázlatot írni." }, { status: 409 })
    const { error: resetError } = await adminClient.from("support_tickets").update({ status: "new", attempts: 0 }).eq("id", id)
    if (resetError) {
      console.error("Ügyfélszolgálati jegy visszaállítási hiba:", resetError)
      return NextResponse.json({ error: "Most nem sikerült új vázlatot kérni." }, { status: 500 })
    }
    const deadline = Date.now() + 55_000
    after(() => draftSupportReply(adminClient, String(ticket.feedback_id), { deadline }))
    return NextResponse.json({ ok: true }, { status: 202 })
  }

  const decided = { decided_at: new Date().toISOString(), decided_by: userId }
  if (action === "close") {
    const { error: closeError } = await adminClient.from("support_tickets").update({ status: "closed", ...decided }).eq("id", id)
    if (closeError) {
      console.error("Ügyfélszolgálati jegy lezárási hiba:", closeError)
      return NextResponse.json({ error: "Most nem sikerült lezárni." }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  }

  const reply = typeof body?.reply === "string" ? body.reply.trim() : ""
  if (reply.length < 3 || reply.length > MAX_REPLY) return NextResponse.json({ error: `A válasz 3–${MAX_REPLY} karakter legyen.` }, { status: 400 })
  const { data: feedback, error: feedbackError } = await adminClient.from("test_feedback").select("message, user_email, created_at").eq("id", ticket.feedback_id).maybeSingle()
  if (feedbackError) {
    console.error("Visszajelzés lekérdezési hiba:", feedbackError)
    return NextResponse.json({ error: "A visszajelzést most nem sikerült betölteni." }, { status: 500 })
  }
  if (!feedback?.user_email) return NextResponse.json({ error: "Ennek a visszajelzésnek nincs e-mail-címe, nem lehet válaszolni rá." }, { status: 409 })

  const letter = renderSupportReply({ reply, original: String(feedback.message), sentOn: String(feedback.created_at) })
  const [sent] = await sendMails([{ to: feedback.user_email, ...letter }])
  if (!sent) return NextResponse.json({ error: "A levél most nem ment el. Próbáld újra később." }, { status: 502 })
  const { error: saveError } = await adminClient.from("support_tickets").update({ status: "sent", sent_reply: reply, ...decided }).eq("id", id)
  if (saveError) console.error("Ügyfélszolgálati jegy mentési hiba (a levél elment):", saveError)
  return NextResponse.json({ ok: true })
}
