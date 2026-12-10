import { Resend } from "resend"
import { getReplyToEmail } from "@/lib/email-html"

// replyTo: ha nincs megadva, a válasz a Matrózkereső címére megy.
export type Mail = { to: string; subject: string; html: string; text: string; headers?: Record<string, string>; replyTo?: string }

// Ennyi levél mehet egy hívásban (a Resend korlátja).
const BATCH_SIZE = 100
// Egyenkénti küldésnél ennyi szünet kell, hogy ne érjük el a másodpercenkénti korlátot.
const SINGLE_SEND_PAUSE_MS = 600

export function getMailSender() {
  const apiKey = process.env.RESEND_API_KEY
  const email = process.env.RESEND_FROM_EMAIL?.trim()
  if (!apiKey || !email || /yourdomain\.com|localhost|127\.0\.0\.1|resend\.dev/i.test(email)) return null
  return { apiKey, from: `${process.env.RESEND_FROM_NAME?.trim() || "Matrózkereső"} <${email}>` }
}

// Személyre szóló levelek küldése. Levelenként visszaadja, hogy elment-e; hibát nem dob.
export async function sendMails(mails: Mail[]): Promise<boolean[]> {
  if (mails.length === 0) return []
  const sender = getMailSender()
  if (!sender) {
    console.error("A levélküldés beállítása hiányzik vagy érvénytelen.")
    return mails.map(() => false)
  }

  const resend = new Resend(sender.apiKey)
  const attempt = async (send: () => Promise<{ error: { name?: string; message: string } | null }>) => {
    try {
      return (await send()).error
    } catch (error) {
      return { message: error instanceof Error ? error.message : String(error) }
    }
  }

  const sent: boolean[] = []
  for (let start = 0; start < mails.length; start += BATCH_SIZE) {
    const payload = mails.slice(start, start + BATCH_SIZE).map((mail) => ({
      from: sender.from,
      to: [mail.to],
      replyTo: mail.replyTo ?? getReplyToEmail(),
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: mail.headers,
    }))
    const batchError = await attempt(() => resend.batch.send(payload))
    if (!batchError) {
      sent.push(...payload.map(() => true))
      continue
    }
    console.error("Csomagos levélküldési hiba:", batchError)
    if (/quota/i.test(`${batchError.name ?? ""} ${batchError.message}`)) {
      sent.push(...payload.map(() => false))
      continue
    }
    // Egyetlen hibás cím az egész csomagot megállítja, ezért ilyenkor egyenként próbáljuk.
    for (const mail of payload) {
      await new Promise((resolve) => setTimeout(resolve, SINGLE_SEND_PAUSE_MS))
      const error = await attempt(() => resend.emails.send(mail))
      if (error) console.error("Levélküldési hiba:", error)
      sent.push(!error)
    }
  }
  return sent
}
