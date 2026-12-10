import { escapeHtml, getAppBaseUrl, getReplyToEmail } from "@/lib/email-html"
import {
  budapestDateKey,
  capitalizeFirst,
  daysBetween,
  formatDay,
  formatEventDays,
  formatMeetingTime,
  givenName,
  weekdayIndex,
} from "@/lib/event-format"
import { createAnswerToken, createSettingsToken } from "@/lib/mail-links"
import type { Mail } from "@/lib/mailer"
import { hungarianArticle } from "@/lib/notifications"
import type { EventSnapshot, MailEvent, MailItem } from "@/lib/team-digest"

// A csapatnak szóló levelek: napi összefoglaló, sürgős változás, felvétel a csapatba, és a kapitánynak a
// csatlakozási kérés. A nevekhez nem teszünk ragot, mert szabadon beírt névnél az gyakran hibás lenne.

type Letter = Omit<Mail, "to">
type Recipient = { id: string; name: string | null }

const LOGO_URL = "https://www.matrozkereso.com/matrozkereso-logo-csomag/png/matrozkereso-logo-512.png"
const ITEMS_SHOWN = 8

const INK = "#0c192a"
const MUTED = "#525c69"
const BODY = "#3b4756"
const BRAND = "#0e3f57"
const ATTENTION = "#8a3f12"
const SUCCESS = "#1d6b43"
const DANGER = "#a3211b"

// ----- Építőelemek -----

function paragraph(html: string, style = "") {
  return `<p style="margin:0;font-size:15px;line-height:23px;color:${BODY};${style}">${html}</p>`
}

function card(html: string) {
  return `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#ffffff;border-radius:14px;padding:18px 18px 18px">${html}</td></tr></table></td></tr>`
}

function button(href: string, label: string, primary: boolean) {
  const colors = primary ? `background:${BRAND};border:1px solid ${BRAND};color:#ffffff` : `background:#ffffff;border:1px solid #b4c3cd;color:${BRAND}`
  return `<a href="${escapeHtml(href)}" style="display:block;padding:13px 10px;border-radius:10px;font-size:16px;line-height:20px;font-weight:700;text-align:center;text-decoration:none;${colors}">${escapeHtml(label)}</a>`
}

function struck(text: string) {
  return `<span style="color:${MUTED};text-decoration:line-through">${escapeHtml(text)}</span>`
}

function shell({ preheader, cards, footer }: { preheader: string; cards: string[]; footer: string }) {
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

function footerLink(href: string, label: string) {
  return `<a href="${escapeHtml(href)}" style="color:${BRAND};font-weight:700">${escapeHtml(label)}</a>`
}

function greeting(recipient: Recipient) {
  const name = givenName(recipient.name)
  return name ? `Szia ${name}!` : "Szia!"
}

// ----- Események -----

function answerUrls(userId: string, event: MailEvent) {
  const base = `${getAppBaseUrl()}/valasz/${createAnswerToken(userId, event.id, event.endDate ?? event.startDate)}`
  return { yes: `${base}?v=megyek`, no: `${base}?v=nem` }
}

function eventLine(event: EventSnapshot) {
  return [capitalizeFirst(formatEventDays(event.startDate, event.endDate)), event.location].filter(Boolean).join(" · ")
}

function meetingLine(value: string | null) {
  const time = formatMeetingTime(value)
  return time ? `Találkozó ${time}-kor` : null
}

function waitingLabel(daysLeft: number) {
  const when = daysLeft === 7 ? "Egy hét múlva" : daysLeft === 2 ? "Holnapután" : daysLeft === 1 ? "Holnap" : daysLeft <= 0 ? "Ma" : null
  return when ? `${when} lesz, még nem válaszoltál` : "Még nem válaszoltál"
}

// Egy esemény a levélben: HTML-kártya és ugyanaz sima szövegként.
function renderItem(item: MailItem, userId: string, showBoat: boolean, newLabel = "Új esemény"): { html: string; text: string } {
  const { event } = item
  const label =
    item.kind === "cancelled"
      ? { text: "Elmarad", color: DANGER }
      : item.kind === "new"
        ? { text: newLabel, color: SUCCESS }
        : item.kind === "waiting"
          ? { text: waitingLabel(item.daysLeft), color: ATTENTION }
          : item.answer === "confirmed"
            ? { text: "Változott, és te mész", color: BRAND }
            : { text: "Változott, még nem válaszoltál", color: ATTENTION }

  const html: string[] = [`<p style="margin:0 0 4px;font-size:13px;line-height:18px;font-weight:700;color:${label.color}">${showBoat ? `${escapeHtml(event.boatName)} · ` : ""}${label.text}</p>`]
  const text: string[] = [`${showBoat ? `${event.boatName} · ` : ""}${label.text.toUpperCase()}`]
  const title = (content: string) => `<p style="margin:0 0 4px;font-size:18px;line-height:24px;font-weight:700;color:${INK}">${content}</p>`

  if (item.kind === "changed") {
    const { before } = item
    const line = (old: string | null, next: string | null) => {
      if (old === next) return next ? paragraph(escapeHtml(next)) : ""
      return paragraph([old ? struck(old) : "", next ? `<strong style="color:${INK}">${escapeHtml(next)}</strong>` : ""].filter(Boolean).join("<br>"))
    }
    html.push(title(before.title === event.title ? escapeHtml(event.title) : `${struck(before.title)}<br>${escapeHtml(event.title)}`))
    html.push(line(eventLine(before), eventLine(event)), line(meetingLine(before.meetingTime), meetingLine(event.meetingTime)))
    text.push(event.title, eventLine(event))
    if (eventLine(before) !== eventLine(event)) text.push(`Korábban: ${eventLine(before)}`)
    const [oldMeeting, newMeeting] = [meetingLine(before.meetingTime), meetingLine(event.meetingTime)]
    if (newMeeting) text.push(newMeeting)
    if (oldMeeting && oldMeeting !== newMeeting) text.push(newMeeting ? `Korábban: ${oldMeeting}` : `A korábbi találkozó (${formatMeetingTime(before.meetingTime)}) már nem érvényes.`)
  } else {
    html.push(title(item.kind === "cancelled" ? `<span style="text-decoration:line-through">${escapeHtml(event.title)}</span>` : escapeHtml(event.title)))
    html.push(paragraph(escapeHtml(eventLine(event))))
    text.push(event.title, eventLine(event))
    const meeting = item.kind === "cancelled" ? null : meetingLine(event.meetingTime)
    if (meeting) {
      html.push(paragraph(escapeHtml(meeting), `font-weight:700;color:${INK}`))
      text.push(meeting)
    }
    if (item.kind === "waiting" && item.going > 0) {
      const going = `Eddig ${item.going} fő megy a ${item.crew} fős csapatból.`
      html.push(paragraph(going))
      text.push(going)
    }
  }

  const open = item.kind === "new" || item.kind === "waiting" || (item.kind === "changed" && item.answer === "open" && item.canAnswer)
  if (open) {
    const urls = answerUrls(userId, event)
    html.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;table-layout:fixed"><tr><td style="padding-right:4px">${button(urls.yes, "Megyek", true)}</td><td style="padding-left:4px">${button(urls.no, "Nem megyek", false)}</td></tr></table>`)
    text.push(`Megyek: ${urls.yes}`, `Nem megyek: ${urls.no}`)
  } else if (item.kind === "changed" && item.canAnswer && (item.before.startDate !== event.startDate || item.before.endDate !== event.endDate)) {
    // Más napra került: aki így nem ér rá, innen lemondhatja.
    const urls = answerUrls(userId, event)
    html.push(`<div style="margin-top:14px">${button(urls.no, "Mégsem tudok menni", false)}</div>`)
    text.push(`Mégsem tudok menni: ${urls.no}`)
  } else if (item.kind === "changed" && !item.canAnswer) {
    html.push(paragraph("Ha így nem jó, szólj a kapitánynak.", `margin-top:8px;color:${MUTED}`))
    text.push("Ha így nem jó, szólj a kapitánynak.")
  }
  return { html: html.filter(Boolean).join(""), text: text.join("\n") }
}

// ----- Beállítások és leiratkozás -----

function settingsLinks(userId: string, kind: "daily" | "urgent") {
  const token = createSettingsToken(userId)
  const page = `${getAppBaseUrl()}/levelek/${token}`
  return {
    settings: page,
    unsubscribe: `${page}?ki=${kind === "daily" ? "napi" : "surgos"}`,
    // A levelezők leiratkozás gombja: egyetlen POST, oldal megnyitása nélkül.
    headers: {
      "List-Unsubscribe": `<${getAppBaseUrl()}/api/email-preferences/unsubscribe?token=${token}&kind=${kind}>, <mailto:${getReplyToEmail()}?subject=Leiratkozas>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  }
}

// ----- Napi összefoglaló -----

export function digestSubject(items: MailItem[]) {
  const boats = new Set(items.map((item) => item.event.boatName))
  const prefix = boats.size === 1 ? `${items[0].event.boatName}: ` : ""
  const write = (text: string) => prefix + (prefix ? text : capitalizeFirst(text))
  const open = items.filter((item) => item.kind === "new" || item.kind === "waiting" || (item.kind === "changed" && item.answer === "open" && item.canAnswer))
  if (open.length === 1) return `${prefix}${open[0].event.title}, ${formatDay(open[0].event.startDate)} Ott leszel?`
  if (open.length > 1) return write(`${open.length} esemény vár a válaszodra`)
  const cancelled = items.filter((item) => item.kind === "cancelled")
  if (cancelled.length === 1) return `${prefix}${cancelled[0].event.title} (${formatDay(cancelled[0].event.startDate)}) elmarad`
  if (cancelled.length > 1) return write(`${cancelled.length} esemény elmarad`)
  return write(items.length === 1 ? "változott egy esemény" : `${items.length} esemény változott`)
}

function digestIntro(items: MailItem[]) {
  const count = (kind: MailItem["kind"]) => items.filter((item) => item.kind === kind).length
  const parts = [
    count("new") > 0 ? `${count("new")} új esemény` : null,
    count("changed") > 0 ? `${count("changed")} változás` : null,
    count("cancelled") > 0 ? `${count("cancelled")} elmaradó esemény` : null,
  ].filter((part): part is string => part !== null)
  const waiting = count("waiting")
  if (parts.length === 0) return waiting === 1 ? "Egy közelgő eseményre még nem válaszoltál." : `${waiting} közelgő eseményre még nem válaszoltál.`
  return `A csapatodban: ${parts.join(", ")}.${waiting > 0 ? ` ${waiting === 1 ? "Egy" : waiting} másik eseményre még nem válaszoltál.` : ""}`
}

export function renderDigest(recipient: Recipient, items: MailItem[]): Letter {
  const showBoat = new Set(items.map((item) => item.event.boatId)).size > 1
  const shown = items.slice(0, ITEMS_SHOWN).map((item) => renderItem(item, recipient.id, showBoat))
  const hidden = items.length - shown.length
  const links = settingsLinks(recipient.id, "daily")
  const intro = digestIntro(items)
  const note = "Naponta legfeljebb egy ilyen levelet küldünk, és csak akkor, ha van újdonság."
  const moreUrl = `${getAppBaseUrl()}/csapataim`

  return {
    subject: digestSubject(items),
    headers: links.headers,
    html: shell({
      preheader: intro,
      cards: [
        card(paragraph(escapeHtml(greeting(recipient)), `margin-bottom:4px;font-size:16px;font-weight:700;color:${INK}`) + paragraph(escapeHtml(intro))),
        ...shown.map((item) => card(item.html)),
        hidden > 0 ? card(button(moreUrl, `Még ${hidden} esemény a Csapataim oldalon`, false)) : "",
      ].filter(Boolean),
      footer: `${note}<br>${footerLink(links.settings, "Levelek beállítása")} · ${footerLink(links.unsubscribe, "Leiratkozás")}`,
    }),
    text: [greeting(recipient), intro, ...shown.map((item) => item.text), hidden > 0 ? `Még ${hidden} esemény: ${moreUrl}` : null, note, `Levelek beállítása: ${links.settings}`, `Leiratkozás: ${links.unsubscribe}`].filter(Boolean).join("\n\n"),
  }
}

// ----- Sürgős levél -----

const WEEKDAY_ADJECTIVES = ["vasárnapi", "hétfői", "keddi", "szerdai", "csütörtöki", "pénteki", "szombati"]
const ON_WEEKDAYS = ["vasárnap", "hétfőn", "kedden", "szerdán", "csütörtökön", "pénteken", "szombaton"]
const EVENT_WORDS: Record<string, { name: string; object: string }> = {
  Verseny: { name: "verseny", object: "versenyét" },
  Edzés: { name: "edzés", object: "edzését" },
}
const OTHER_EVENT = { name: "esemény", object: "eseményét" }

function relativeDayWords(dateKey: string, todayKey: string) {
  const days = daysBetween(todayKey, dateKey)
  if (days <= 0) return { adjective: "mai", on: "ma" }
  if (days === 1) return { adjective: "holnapi", on: "holnap" }
  return { adjective: WEEKDAY_ADJECTIVES[weekdayIndex(dateKey)], on: ON_WEEKDAYS[weekdayIndex(dateKey)] }
}

export function renderUrgent(recipient: Recipient, captainName: string | null, item: MailItem, todayKey = budapestDateKey()): Letter {
  const { event } = item
  // A csapat a régi időpontján ismeri az eseményt, ezért módosításnál arra hivatkozunk.
  const known = item.kind === "changed" ? item.before : event
  const words = EVENT_WORDS[known.type] ?? OTHER_EVENT
  const day = relativeDayWords(known.startDate, todayKey)
  const captain = givenName(captainName) || "A kapitány"
  const [subject, sentence] =
    item.kind === "cancelled"
      ? [`Elmarad a ${day.adjective} ${words.name}`, `${captain} lemondta a csapat ${day.adjective} ${words.object}. Nincs vele teendőd.`]
      : item.kind === "changed"
        ? [`Változott a ${day.adjective} ${words.name}`, `${captain} módosította a csapat ${day.adjective} ${words.object}.`]
        : [`Új ${words.name} ${day.on}`, `${captain} új eseményt vett fel, és már ${day.on} lesz.`]
  const rendered = renderItem(item, recipient.id, false)
  const links = settingsLinks(recipient.id, "urgent")
  const teamUrl = `${getAppBaseUrl()}/csapataim?hajo=${encodeURIComponent(event.boatId)}`
  const note = "Azonnal írunk, ha egy 3 napon belüli esemény változik vagy elmarad."

  return {
    subject: `${subject} (${event.boatName})`,
    headers: links.headers,
    html: shell({
      preheader: sentence,
      cards: [
        card(paragraph(escapeHtml(greeting(recipient)), `margin-bottom:4px;font-size:16px;font-weight:700;color:${INK}`) + paragraph(escapeHtml(sentence))),
        card(rendered.html),
        `<tr><td style="padding:0 0 12px">${button(teamUrl, "A csapat többi eseménye", false)}</td></tr>`,
      ],
      footer: `${note}<br>${footerLink(links.settings, "Levelek beállítása")}`,
    }),
    text: [greeting(recipient), sentence, rendered.text, `A csapat többi eseménye: ${teamUrl}`, note, `Levelek beállítása: ${links.settings}`].join("\n\n"),
  }
}

// ----- Felvétel a csapatba -----

export function renderWelcomeToTeam({
  recipient,
  boat,
  captain,
  events,
}: {
  recipient: Recipient
  boat: { id: string; name: string }
  captain: { name: string | null; email: string | null; phone: string | null }
  // A következő események, amelyekre még nem válaszolt.
  events: MailEvent[]
}): Letter {
  const team = `${hungarianArticle(boat.name)} ${boat.name}`
  const captainName = captain.name?.trim() || "A kapitány"
  const teamUrl = `${getAppBaseUrl()}/csapataim?hajo=${encodeURIComponent(boat.id)}`
  const shown = events.map((event) => renderItem({ kind: "new", event }, recipient.id, false, "Közelgő esemény"))
  const sentence = `Mostantól ${team} csapatának tagja vagy. Látod az eseményeit, és jelezheted, mikor mész.`
  const contact = [
    captain.phone ? `<a href="tel:${escapeHtml(captain.phone.replace(/\s+/g, ""))}" style="color:${BRAND}">${escapeHtml(captain.phone)}</a>` : "",
    captain.email ? `<a href="mailto:${escapeHtml(captain.email)}" style="color:${BRAND}">${escapeHtml(captain.email)}</a>` : "",
  ].filter(Boolean)

  return {
    subject: `Csatlakoztál ${team} csapatához`,
    html: shell({
      preheader: sentence,
      cards: [
        card(paragraph(escapeHtml(greeting(recipient)), `margin-bottom:4px;font-size:16px;font-weight:700;color:${INK}`) + paragraph(escapeHtml(sentence))),
        card(`<p style="margin:0 0 4px;font-size:13px;line-height:18px;font-weight:700;color:${MUTED}">A kapitányod</p><p style="margin:0 0 2px;font-size:17px;line-height:24px;font-weight:700;color:${INK}">${escapeHtml(captainName)}</p>${contact.length > 0 ? paragraph(contact.join("<br>")) : ""}`),
        ...shown.map((item) => card(item.html)),
        `<tr><td style="padding:0 0 12px">${button(teamUrl, "Csapataim megnyitása", shown.length === 0)}</td></tr>`,
      ],
      footer: "A csapattagok látják egymás nevét, telefonszámát és e-mail-címét. Kilépni bármikor tudsz a Csapataim oldalon.",
    }),
    text: [greeting(recipient), sentence, `A kapitányod: ${[captainName, captain.phone, captain.email].filter(Boolean).join(", ")}`, ...shown.map((item) => item.text), `Csapataim: ${teamUrl}`].join("\n\n"),
  }
}

// ----- Csatlakozási kérés a kapitánynak -----

export function renderJoinRequests({ captain, boatName, names }: { captain: Recipient; boatName: string; names: string[] }): Letter {
  const team = `${hungarianArticle(boatName)} ${boatName}`
  const url = `${getAppBaseUrl()}/kapitany-dashboard?ful=csapat`
  const who = names.length === 1 ? names[0] : `${names.length} ember`
  const sentence = `${who} a meghívó linken kérte, hogy vedd fel ${team} csapatába. Ha jóváhagyod, látjátok egymás elérhetőségét, és ${names.length === 1 ? "megkapja" : "megkapják"} a csapat eseményeit.`
  const list = names.length > 1 ? names.map((name) => `• ${name}`) : []

  return {
    subject: `${who} csatlakozna ${team} csapatához`,
    html: shell({
      preheader: sentence,
      cards: [
        card(
          paragraph(escapeHtml(greeting(captain)), `margin-bottom:4px;font-size:16px;font-weight:700;color:${INK}`) +
            paragraph(escapeHtml(sentence)) +
            (list.length > 0 ? paragraph(list.map(escapeHtml).join("<br>"), `margin-top:8px;color:${INK}`) : "") +
            `<div style="margin-top:16px">${button(url, names.length === 1 ? "Megnézem a kérést" : "Megnézem a kéréseket", true)}</div>`,
        ),
      ],
      footer: "Ha nem ismered, aki jelentkezett, nyugodtan utasítsd el. A linket a Hajóm oldalon bármikor kikapcsolhatod.",
    }),
    text: [greeting(captain), sentence, ...list, `Kérések: ${url}`].join("\n\n"),
  }
}
