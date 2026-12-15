import type { SupabaseClient } from "@supabase/supabase-js"
import { isAdVisibleByDate } from "@/lib/ad-visibility"
import { firstRow } from "@/lib/api-request"
import { crewRoleLabel, normalizeCrewRoles } from "@/lib/crew-roles"
import { escapeHtml, getAppBaseUrl, getReplyToEmail } from "@/lib/email-html"
import { listingPath } from "@/lib/listing"
import { adMatchesAlert, normalizeAlertCondition, readLevel, type AlertCondition } from "@/lib/listing-alert-condition"
import { BRAND, button, card, greeting, INK, link, MUTED, paragraph, shell, type Letter, type Recipient } from "@/lib/mail-layout"
import { createSettingsToken } from "@/lib/mail-links"
import { sendMails } from "@/lib/mailer"
import { formatListingDate } from "@/lib/open-listings"
import type { Level } from "@/lib/profile-completion"
import { loadPeople, selectAll, selectByIds } from "@/lib/team-mail-data"

// „Szólunk, ha lesz szabad hely”: az esti futás (lib/daily-job.ts) összegyűjti a feliratkozóknak a feliratkozásuk
// vagy az előző levelük óta feladott, hozzájuk illő hirdetéseket, és egy embernek legfeljebb hetente egy levelet küld.
// A saját hirdetés, a már megpályázott és a saját csapata hajójáé nem kerül bele.

const DAY_MS = 86_400_000
// Hetente legfeljebb egy levél. Az esti futás nem mindig ugyanakkor indul, ezért fél nap ráhagyással.
export const ALERT_INTERVAL_MS = 7 * DAY_MS - 12 * 60 * 60_000
// Ennél régebbi hirdetést már nem küldünk újdonságként.
const NEWS_MS = 30 * DAY_MS
// Egy levélben legfeljebb ennyi hirdetés; a többit a Szabad helyek oldal mutatja.
const LISTINGS_SHOWN = 8

export type AlertRow = { id: string; user_id: string; posts: string[] | null; commitment: string | null; created_at: string; last_sent_at: string | null }

export type AlertAdRow = {
  id: string
  user_id: string
  boat_id: string
  title: string | null
  location: string | null
  date_text: string | null
  start_date: string | null
  end_date: string | null
  commitment: string | null
  positions: unknown
  crew_needed: number | null
  experience_level: string | null
  created_at: string
  boat: { name: string | null; type: string | null; is_deleted: boolean } | { name: string | null; type: string | null; is_deleted: boolean }[] | null
}

export type AlertLetter = { userId: string; alertIds: string[]; ads: AlertAdRow[]; conditions: AlertCondition[] }

export type AlertContext = {
  levels: Map<string, Level | null>
  // „felhasználó:hirdetés”
  applied: Set<string>
  // „felhasználó:hajó”: ahol csapattag, annak a hajónak a hirdetése nem újdonság neki.
  teamBoats: Set<string>
  // „felhasználó:felhasználó”, mindkét irányban: a letiltással érintett fél hirdetése nem kerül a levélbe.
  blocked?: Set<string>
}

// Ki kap ma levelet, és mivel. A felhasználó minden feliratkozását együtt nézzük: hetente egy levél, akárhány
// feliratkozása van. Egy feliratkozásnál a feliratkozás vagy az előző levél óta feladott hirdetések számítanak.
export function findAlertLetters(alerts: AlertRow[], ads: AlertAdRow[], context: AlertContext, now = new Date()): AlertLetter[] {
  const byUser = new Map<string, AlertRow[]>()
  for (const alert of alerts) byUser.set(alert.user_id, [...(byUser.get(alert.user_id) ?? []), alert])

  const letters: AlertLetter[] = []
  for (const [userId, own] of byUser) {
    const lastSent = own.reduce<string | null>((latest, alert) => (alert.last_sent_at && (!latest || alert.last_sent_at > latest) ? alert.last_sent_at : latest), null)
    if (lastSent && now.getTime() - new Date(lastSent).getTime() < ALERT_INTERVAL_MS) continue
    const level = context.levels.get(userId) ?? null
    const found = new Map<string, AlertAdRow>()
    for (const alert of own) {
      const condition = normalizeAlertCondition(alert)
      const since = alert.last_sent_at ?? alert.created_at
      for (const ad of ads) {
        if (found.has(ad.id) || ad.created_at <= since) continue
        const boat = firstRow(ad.boat)
        if (!boat || boat.is_deleted || ad.user_id === userId) continue
        if (context.applied.has(`${userId}:${ad.id}`) || context.teamBoats.has(`${userId}:${ad.boat_id}`)) continue
        if (context.blocked?.has(`${userId}:${ad.user_id}`)) continue
        if (!isAdVisibleByDate(ad, now) || !adMatchesAlert(ad, condition, level)) continue
        found.set(ad.id, ad)
      }
    }
    if (found.size === 0) continue
    // Elöl a legközelebbi alkalom, dátum nélkül hátul.
    const sorted = [...found.values()].sort((first, second) => (first.start_date ?? "9999").localeCompare(second.start_date ?? "9999") || second.created_at.localeCompare(first.created_at))
    letters.push({ userId, alertIds: own.map((alert) => alert.id), ads: sorted, conditions: own.map((alert) => normalizeAlertCondition(alert)) })
  }
  return letters
}

// ----- Levél -----

function alertLinks(userId: string) {
  const token = createSettingsToken(userId)
  const page = `${getAppBaseUrl()}/levelek/${token}`
  return {
    settings: page,
    unsubscribe: `${page}?ki=szabad-hely`,
    headers: {
      "List-Unsubscribe": `<${getAppBaseUrl()}/api/email-preferences/unsubscribe?token=${token}&kind=alerts>, <mailto:${getReplyToEmail()}?subject=Leiratkozas>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  }
}

function adLines(ad: AlertAdRow) {
  const boat = firstRow(ad.boat)
  const when = [formatListingDate(ad.start_date, ad.end_date, ad.date_text?.trim() ?? ""), ad.location?.trim()].filter(Boolean).join(" · ")
  const boatLine = [boat?.name?.trim() || "Hajó", boat?.type?.trim()].filter(Boolean).join(" · ")
  const roles = normalizeCrewRoles(ad.positions)
  const posts = (roles.length > 0 ? roles : ["mancsaft"]).map((role) => crewRoleLabel(role)).join(", ")
  const crew = [ad.crew_needed ? `${ad.crew_needed} fő` : null, posts].filter(Boolean).join(" · ")
  const level = ad.experience_level === "kezdo" ? "Kezdőbarát" : ad.experience_level === "profi" ? "Profi" : "Haladó"
  return { title: ad.title?.trim() || "Hirdetés", when, boatLine, crew, level, url: `${getAppBaseUrl()}${listingPath({ id: ad.id, title: ad.title })}` }
}

export function renderListingAlert(recipient: Recipient, ads: AlertAdRow[]): Letter {
  const shown = ads.slice(0, LISTINGS_SHOWN).map(adLines)
  const hidden = ads.length - shown.length
  const links = alertLinks(recipient.id)
  const browseUrl = `${getAppBaseUrl()}/bongeszes`
  const subject = ads.length === 1 ? "Új szabad hely, ami neked illik" : `${ads.length} új szabad hely, ami neked illik`
  const intro =
    ads.length === 1
      ? "Feladtak egy szabad helyet, ami illik ahhoz, amire feliratkoztál."
      : `Feladtak ${ads.length} szabad helyet, ami illik ahhoz, amire feliratkoztál.`
  const note = "Hetente legfeljebb egy ilyen levelet küldünk, és csak akkor, ha van hozzád illő új hely."

  return {
    subject,
    headers: links.headers,
    html: shell({
      preheader: intro,
      cards: [
        card(paragraph(escapeHtml(greeting(recipient)), `margin-bottom:4px;font-size:16px;font-weight:700;color:${INK}`) + paragraph(escapeHtml(intro))),
        ...shown.map((ad) =>
          card(
            `<p style="margin:0 0 4px;font-size:13px;line-height:18px;font-weight:700;color:${BRAND}">${escapeHtml(ad.level)}</p>` +
              `<p style="margin:0 0 4px;font-size:18px;line-height:24px;font-weight:700;color:${INK}">${escapeHtml(ad.title)}</p>` +
              paragraph(escapeHtml(ad.when)) +
              paragraph(escapeHtml(ad.boatLine), `font-weight:700;color:${INK}`) +
              paragraph(escapeHtml(ad.crew), `color:${MUTED}`) +
              `<div style="margin-top:14px">${button(ad.url, "Megnézem", true)}</div>`,
          ),
        ),
        hidden > 0 ? card(button(browseUrl, `Még ${hidden} hely a Szabad helyek között`, false)) : "",
      ].filter(Boolean),
      footer: `${note}<br>${link(links.settings, "Értesítések beállítása")} · ${link(links.unsubscribe, "Leiratkozás")}`,
    }),
    text: [
      greeting(recipient),
      intro,
      ...shown.map((ad) => [ad.level.toUpperCase(), ad.title, ad.when, ad.boatLine, ad.crew, `Megnézem: ${ad.url}`].filter(Boolean).join("\n")),
      hidden > 0 ? `Még ${hidden} hely: ${browseUrl}` : null,
      note,
      `Értesítések beállítása: ${links.settings}`,
      `Leiratkozás: ${links.unsubscribe}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  }
}

// ----- Küldés -----

const AD_COLUMNS = "id, user_id, boat_id, title, location, date_text, start_date, end_date, commitment, positions, crew_needed, experience_level, created_at, boat:boats(name, type, is_deleted)"

export type AlertResult = { due: number; sent: number; deferred: number }

// room: ennyi levél fér még a mai keretbe. onlyEmail: kézi próbánál csak ennek a címnek megy levél (a többit nem
// érinti, a küldés idejét sem írja át). Hibát dob, a napi futás lépése elkapja.
export async function sendListingAlerts(adminClient: SupabaseClient, { now = new Date(), room, onlyEmail = null }: { now?: Date; room: number; onlyEmail?: string | null }): Promise<AlertResult> {
  const alerts = await selectAll<AlertRow>((from, to) => adminClient.from("listing_alerts").select("id, user_id, posts, commitment, created_at, last_sent_at").order("id").range(from, to))
  if (alerts.length === 0) return { due: 0, sent: 0, deferred: 0 }

  const userIds = Array.from(new Set(alerts.map((alert) => alert.user_id)))
  const people = await loadPeople(adminClient, userIds)
  const wanted = onlyEmail ? alerts.filter((alert) => people.get(alert.user_id)?.email.toLowerCase() === onlyEmail.toLowerCase()) : alerts.filter((alert) => people.has(alert.user_id))
  if (wanted.length === 0) return { due: 0, sent: 0, deferred: 0 }
  const wantedUsers = Array.from(new Set(wanted.map((alert) => alert.user_id)))

  const oldest = new Date(now.getTime() - NEWS_MS).toISOString()
  const [ads, profiles, applications, memberships, blocksFrom, blocksTo] = await Promise.all([
    selectAll<AlertAdRow>((from, to) =>
      adminClient.from("ads").select(AD_COLUMNS).eq("is_active", true).eq("is_deleted", false).is("cancelled_at", null).gte("created_at", oldest).order("id").range(from, to)),
    selectByIds<{ id: string; level: string | null }>(wantedUsers, (chunk, from, to) => adminClient.from("users").select("id, level").in("id", chunk).order("id").range(from, to)),
    selectByIds<{ ad_id: string; user_id: string }>(wantedUsers, (chunk, from, to) => adminClient.from("applications").select("ad_id, user_id").in("user_id", chunk).order("id").range(from, to)),
    selectByIds<{ boat_id: string; user_id: string }>(wantedUsers, (chunk, from, to) =>
      adminClient.from("boat_team_members").select("boat_id, user_id").in("user_id", chunk).eq("status", "active").order("id").range(from, to)),
    selectByIds<{ blocker_id: string; blocked_id: string }>(wantedUsers, (chunk, from, to) => adminClient.from("user_blocks").select("blocker_id, blocked_id").in("blocker_id", chunk).order("id").range(from, to)),
    selectByIds<{ blocker_id: string; blocked_id: string }>(wantedUsers, (chunk, from, to) => adminClient.from("user_blocks").select("blocker_id, blocked_id").in("blocked_id", chunk).order("id").range(from, to)),
  ])
  const context: AlertContext = {
    levels: new Map(profiles.map((row) => [String(row.id), readLevel(row.level)])),
    applied: new Set(applications.map((row) => `${row.user_id}:${row.ad_id}`)),
    teamBoats: new Set(memberships.map((row) => `${row.user_id}:${row.boat_id}`)),
    blocked: new Set([...blocksFrom, ...blocksTo].flatMap((row) => [`${row.blocker_id}:${row.blocked_id}`, `${row.blocked_id}:${row.blocker_id}`])),
  }
  const letters = findAlertLetters(wanted, ads, context, now)
  const batch = letters.slice(0, Math.max(0, room))
  if (batch.length < letters.length) console.error(`Napi levélkeret: ${letters.length - batch.length} szabad hely értesítés holnapra maradt.`)

  const sent = await sendMails(batch.map((letter) => {
    const person = people.get(letter.userId)!
    return { to: person.email, ...renderListingAlert(person, letter.ads) }
  }))
  const sentLetters = batch.filter((_, index) => sent[index])
  // Kézi próbánál nem írjuk át: a valódi esti futás ugyanígy küldhessen.
  if (!onlyEmail) {
    const ids = sentLetters.flatMap((letter) => letter.alertIds)
    if (ids.length > 0) {
      const { error } = await adminClient.from("listing_alerts").update({ last_sent_at: now.toISOString() }).in("id", ids)
      if (error) throw error
    }
  }
  if (sentLetters.length > 0) {
    const { error } = await adminClient.from("email_log").insert({ user_id: null, kind: "listing-alert", recipients: sentLetters.length })
    if (error) console.error("A szabad hely értesítés naplózási hibája:", error)
  }
  return { due: letters.length, sent: sentLetters.length, deferred: letters.length - batch.length }
}
