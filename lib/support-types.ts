// Az ügyfélszolgálati jegyek az admin felületen (app/admin/support-inbox.tsx) és az API-ban (app/api/admin/support).
// Külön fájlban, hogy a böngészőbe ne kerüljön a szerveroldali kód.

export type SupportStatus = "new" | "draft" | "sent" | "closed"

export type SupportTicketView = {
  id: number
  status: SupportStatus
  category: string | null
  urgent: boolean
  summary: string | null
  operatorNote: string | null
  draftReply: string | null
  sentReply: string | null
  agentError: string | null
  createdAt: string
  decidedAt: string | null
  feedback: { message: string; pagePath: string | null; email: string | null; createdAt: string } | null
}

export const SUPPORT_CATEGORY_LABELS: Record<string, string> = {
  hiba: "Hiba",
  kerdes: "Kérdés",
  otlet: "Ötlet",
  dicseret: "Dicséret",
  spam: "Spam",
  egyeb: "Egyéb",
}
