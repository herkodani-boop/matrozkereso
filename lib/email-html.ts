// Shared HTML-safety helpers for transactional email templates.

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }
    return entities[character]
  })
}

export function getSafeImageUrl(value: string | null | undefined) {
  if (!value) return null

  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null
  } catch {
    return null
  }
}

const PRODUCTION_URL = "https://www.matrozkereso.com"

// Az oldal nyilvános címe a levelek linkjeihez, a sitemaphez és a megosztási képekhez. Élesben mindig a www-s cím:
// a matrozkereso.com erre irányít át, és a megosztási kép linkje ne átirányításon menjen át, mert azt nem minden
// előnézet követi. A NEXT_PUBLIC_APP_URL a teszten és helyben számít.
export function getAppBaseUrl() {
  if ((process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV) === "production") return PRODUCTION_URL

  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (!configuredUrl || /localhost|127\.0\.0\.1/i.test(configuredUrl)) {
    return PRODUCTION_URL
  }

  try {
    const url = new URL(configuredUrl)
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.toString().replace(/\/$/, "")
    }
    return PRODUCTION_URL
  } catch {
    return PRODUCTION_URL
  }
}

// A rendszerlevelekre adott válasz ide megy. Alapból a feladó domainjén lévő cím, mert a Gmail-es válaszcímet a
// levélszűrők pontlevonással büntetik; a hello@ leveleit a domain MX-rekordjai (forwardemail.net) a kapcsolati címre továbbítják.
export function getReplyToEmail() {
  const configured = process.env.RESEND_REPLY_TO?.trim()
  return configured && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configured) ? configured : "hello@matrozkereso.com"
}

// A feladó neve felhasználói adatból is állhat (a kapitány neve); a címsort elrontó jeleket kivesszük.
export function formatSender(name: string, email: string) {
  const safeName = name.replace(/[\u0000-\u001f"<>,;:@\\]/g, " ").replace(/\s+/g, " ").trim()
  return safeName ? `${safeName} <${email}>` : email
}
