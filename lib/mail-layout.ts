import { escapeHtml } from "@/lib/email-html"
import { givenName } from "@/lib/event-format"
import type { Mail } from "@/lib/mailer"

// A levelek közös kerete és elemei. A levelezők miatt táblázatos HTML, minden stílus az elemen van.

export type Letter = Omit<Mail, "to">
export type Recipient = { id: string; name: string | null }

const LOGO_URL = "https://www.matrozkereso.com/matrozkereso-logo-csomag/png/matrozkereso-logo-512.png"

export const INK = "#0c192a"
export const MUTED = "#525c69"
export const BODY = "#3b4756"
export const BRAND = "#0e3f57"
export const ATTENTION = "#8a3f12"
export const SUCCESS = "#1d6b43"
export const DANGER = "#a3211b"

export function paragraph(html: string, style = "") {
  return `<p style="margin:0;font-size:15px;line-height:23px;color:${BODY};${style}">${html}</p>`
}

export function card(html: string) {
  return `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#ffffff;border-radius:14px;padding:18px 18px 18px">${html}</td></tr></table></td></tr>`
}

export function button(href: string, label: string, primary: boolean, style = "") {
  const colors = primary ? `background:${BRAND};border:1px solid ${BRAND};color:#ffffff` : `background:#ffffff;border:1px solid #b4c3cd;color:${BRAND}`
  return `<a href="${escapeHtml(href)}" style="display:block;padding:13px 10px;border-radius:10px;font-size:16px;line-height:20px;font-weight:700;text-align:center;text-decoration:none;${colors};${style}">${escapeHtml(label)}</a>`
}

export function struck(text: string) {
  return `<span style="color:${MUTED};text-decoration:line-through">${escapeHtml(text)}</span>`
}

export function shell({ preheader, cards, footer }: { preheader: string; cards: string[]; footer: string }) {
  return `<!doctype html>
<html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:${INK}"><tr><td align="center" style="padding:18px 12px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;text-align:left">
<tr><td style="padding:0 4px 14px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:10px"><img src="${LOGO_URL}" alt="" width="36" height="36" style="display:block;width:36px;height:36px;border-radius:9px"></td><td style="font-size:16px;font-weight:700;color:${INK}">Matrózkereső</td></tr></table></td></tr>
${cards.join("\n")}
<tr><td style="padding:8px 10px 0;text-align:center;font-size:13px;line-height:20px;color:${MUTED}">${footer}</td></tr>
</table></td></tr></table>
</body></html>`
}

export function link(href: string, label: string) {
  return `<a href="${escapeHtml(href)}" style="color:${BRAND};font-weight:700">${escapeHtml(label)}</a>`
}

export function greeting(recipient: Recipient) {
  const name = givenName(recipient.name)
  return name ? `Szia ${name}!` : "Szia!"
}
