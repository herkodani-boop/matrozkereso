import { escapeHtml, getAppBaseUrl } from "@/lib/email-html"
import { capitalizeFirst } from "@/lib/event-format"
import { formatListingDays, listingPath } from "@/lib/listing"
import { createApplicationToken } from "@/lib/mail-links"
import { ATTENTION, button, card, DANGER, greeting, INK, MUTED, paragraph, shell, struck, type Letter, type Recipient } from "@/lib/mail-layout"

// Levél a jelentkezőnek, ha a hirdetés más napra vagy máshová kerül, vagy az eseménye elmarad.

export type ListingFacts = { startDate: string | null; endDate: string | null; location: string }

export type ListingChange = {
  applicationId: string
  status: "pending" | "accepted"
  listing: { id: string; title: string; commitment: string | null; boatName: string }
  before: ListingFacts
  // null: elmarad.
  now: ListingFacts | null
}

export function renderListingChange(recipient: Recipient, { applicationId, status, listing, before, now }: ListingChange): Letter {
  const days = (facts: ListingFacts) => capitalizeFirst(formatListingDays({ commitment: listing.commitment, ...facts }))
  const line = (...parts: string[]) => parts.filter(Boolean).join(" · ")
  const strong = (text: string) => paragraph(escapeHtml(text), `font-weight:700;color:${INK}`)
  const title = (html: string) => `<p style="margin:0 0 4px;font-size:18px;line-height:24px;font-weight:700;color:${INK}">${html}</p>`
  const label = (text: string, color: string) => `<p style="margin:0 0 4px;font-size:13px;line-height:18px;font-weight:700;color:${color}">${escapeHtml(text)}</p>`
  const accepted = status === "accepted"

  const letter = (subject: string, intro: string, cardHtml: string, cardText: string[]): Letter => ({
    subject: `${subject}: ${listing.title}`,
    html: shell({
      preheader: intro,
      cards: [card(paragraph(escapeHtml(greeting(recipient)), `margin-bottom:4px;font-size:16px;font-weight:700;color:${INK}`) + paragraph(escapeHtml(intro))), card(cardHtml)],
      footer: "Azért kaptad, mert jelentkeztél erre a hirdetésre.",
    }),
    text: [greeting(recipient), intro, cardText.filter(Boolean).join("\n"), "Azért kaptad, mert jelentkeztél erre a hirdetésre."].join("\n\n"),
  })

  if (!now) {
    const facts = line(days(before), listing.boatName, before.location)
    const others = `${getAppBaseUrl()}/bongeszes`
    return letter(
      "Elmarad",
      `Elmarad egy alkalom, amire ${accepted ? "felvettek" : "jelentkeztél"}. Nincs vele teendőd.`,
      label("Elmarad", DANGER) + title(`<span style="text-decoration:line-through">${escapeHtml(listing.title)}</span>`) + paragraph(escapeHtml(facts)) + `<div style="margin-top:14px">${button(others, "Más szabad helyek", false)}</div>`,
      ["ELMARAD", listing.title, facts, `Más szabad helyek: ${others}`],
    )
  }

  const [oldDays, newDays] = [days(before), days(now)]
  const dayChanged = oldDays !== newDays
  const placeChanged = before.location !== now.location
  const what = dayChanged && placeChanged ? "Változott a nap és a helyszín" : dayChanged ? "Változott a nap" : "Változott a helyszín"
  // Ami nem változott, az egy sorban marad a hajó nevével.
  const rest = line(dayChanged ? "" : newDays, listing.boatName, placeChanged ? "" : now.location)
  const changes = [dayChanged ? [oldDays, newDays] : null, placeChanged ? [before.location, now.location] : null].filter((pair) => pair !== null)
  const listingUrl = `${getAppBaseUrl()}${listingPath(listing)}`
  const withdrawUrl = `${getAppBaseUrl()}/jelentkezes/${createApplicationToken(applicationId)}`
  // A hosszabb feliratú gomb a szélesebb, hogy keskeny telefonon se törjön két sorba.
  const compact = "font-size:15px;padding:13px 6px"

  return letter(
    dayChanged && !placeChanged ? "Más napra került" : what,
    accepted ? "Változott egy alkalom, amire felvettek. A helyed továbbra is megvan." : "Változott egy hirdetés, amire jelentkeztél. A jelentkezésed továbbra is él.",
    label(what, ATTENTION) +
      title(escapeHtml(listing.title)) +
      changes.map(([old, next]) => (old ? paragraph(struck(old)) : "") + strong(next)).join("") +
      paragraph(escapeHtml(rest)) +
      paragraph("Ha így is jó, nincs teendőd.", `margin-top:14px;color:${MUTED}`) +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;table-layout:fixed"><tr><td width="40%" style="padding-right:4px">${button(listingUrl, "Megnézem", false, compact)}</td><td width="60%" style="padding-left:4px">${button(withdrawUrl, "Így nem tudok menni", false, compact)}</td></tr></table>`,
    [
      what.toUpperCase(),
      listing.title,
      ...changes.flatMap(([old, next]) => [next, old ? `Korábban: ${old}` : ""]),
      rest,
      "Ha így is jó, nincs teendőd.",
      `Megnézem: ${listingUrl}`,
      `Így nem tudok menni: ${withdrawUrl}`,
    ],
  )
}
