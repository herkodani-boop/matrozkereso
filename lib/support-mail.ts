import { escapeHtml } from "@/lib/email-html"
import { card, MUTED, paragraph, shell, type Letter } from "@/lib/mail-layout"

// Az üzemeltető által jóváhagyott válasz egy visszajelzésre (admin, Ügyfélszolgálat). Alatta az eredeti üzenet, hogy a
// címzett tudja, mire jön a válasz; a válaszlevél a Matrózkereső címére megy vissza.
const sentAt = new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" })

export const SUPPORT_REPLY_SUBJECT = "Válasz a visszajelzésedre"

export function renderSupportReply({ reply, original, sentOn }: { reply: string; original: string; sentOn: string }): Letter {
  const date = sentAt.format(new Date(sentOn))
  const quote = paragraph(
    `<span style="display:block;margin-bottom:4px;font-size:13px;font-weight:700;color:${MUTED}">Ezt írtad (${escapeHtml(date)}):</span>${escapeHtml(original)}`,
    "margin-top:16px;padding:10px 12px;border-left:3px solid #b4c3cd;background:#f8fafc;font-size:14px;white-space:pre-line",
  )
  return {
    subject: SUPPORT_REPLY_SUBJECT,
    html: shell({
      preheader: reply.split("\n").find((line) => line.trim() && !/^szia/i.test(line.trim()))?.trim() ?? reply.slice(0, 80),
      cards: [card(paragraph(escapeHtml(reply), "white-space:pre-line") + quote)],
      footer: "Erre a levélre válaszolva is írhatsz nekünk.",
    }),
    text: `${reply}\n\n---\nEzt írtad (${date}):\n${original}`,
  }
}
