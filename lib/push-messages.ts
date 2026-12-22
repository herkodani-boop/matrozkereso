import { createHash } from "node:crypto"
import { daysBetween, formatEventDays, formatMeetingTime } from "@/lib/event-format"
import { listingPath } from "@/lib/listing"
import type { ListingChange } from "@/lib/listing-mail"
import type { PushItem } from "@/lib/push"
import { URGENT_DAYS, type MailEvent, type MailItem } from "@/lib/team-digest"
import { urgentWords } from "@/lib/team-mail"

// A push-értesítések szövege és kulcsa. A kulcs mondja meg, mi számít „ugyanannak” (lib/push.ts: egyszer megy ki),
// az url, hogy a koppintás melyik oldalt nyitja meg az appban. A szövegek a levelekét követik, röviden.

export function newApplicationPush(captainId: string, application: { id: string; applicantName: string; listingTitle: string }): PushItem {
  return {
    userId: captainId,
    key: `application-new:${application.id}`,
    message: {
      title: `Új jelentkező: ${application.applicantName}`,
      body: `A(z) ${application.listingTitle} hirdetésedre. Fogadd el vagy utasítsd el a kapitányi felületen.`,
      url: "/kapitany-dashboard?ful=hirdetesek",
    },
  }
}

type ApplicationDecision = "accepted" | "rejected" | "revoked"

// decidedAt: a döntés ideje. A kulcs része, mert a kapitány meggondolhatja magát: a visszavonás utáni újabb elfogadásról
// is szólni kell.
export function applicationDecisionPush(applicantId: string, decision: ApplicationDecision, application: { id: string; listingTitle: string; boatName: string | null; decidedAt: string }): PushItem {
  const what = `${application.listingTitle}${application.boatName ? ` (${application.boatName})` : ""}`
  const messages: Record<ApplicationDecision, PushItem["message"]> = {
    accepted: { title: "Elfogadták a jelentkezésed", body: `${what}. A kapitány hamarosan keres, vagy már meg is osztotta az elérhetőségét.`, url: "/" },
    rejected: { title: "Most nem jött össze", body: `${what}: a kapitány ezúttal nem tudott helyet adni. Nézz körül a többi szabad hely között.`, url: "/bongeszes" },
    revoked: { title: "Visszavonták az elfogadást", body: `${what}. A jelentkezésed újra elbírálás alatt van.`, url: "/" },
  }
  return { userId: applicantId, key: `application-${decision}:${application.id}:${new Date(application.decidedAt).getTime()}`, message: messages[decision] }
}

export function teamInvitationPush(userId: string, invitation: { id: string; captainName: string; boatName: string; path: string }): PushItem {
  return {
    userId,
    key: `team-invitation:${invitation.id}`,
    message: { title: `Meghívó a(z) ${invitation.boatName} csapatába`, body: `${invitation.captainName} meghívott a csapatába. Koppints ide az elfogadáshoz.`, url: invitation.path },
  }
}

function eventLine(event: MailEvent) {
  const time = formatMeetingTime(event.meetingTime)
  return [event.title, `${formatEventDays(event.startDate, event.endDate)}${time ? `, ${time}` : ""}`, event.location].filter(Boolean).join(" · ")
}

// A sürgős levél párja, bejegyzésenként (event_updates.id) egyszer.
export function urgentPush(userId: string, updateId: number, item: MailItem, captainName: string | null, todayKey: string): PushItem {
  const { subject } = urgentWords(item, captainName, todayKey)
  const body = item.kind === "cancelled" ? `${item.event.boatName}: ${item.event.title}. Nincs vele teendőd.` : `${item.event.boatName}: ${eventLine(item.event)}`
  return {
    userId,
    key: `event-update:${item.event.id}:${updateId}`,
    message: { title: subject, body, url: `/csapataim?hajo=${encodeURIComponent(item.event.boatId)}` },
  }
}

// Emlékeztető a még nem válaszolt csapattagnak, ugyanazokon a napokon, mint a napi levélben (7 és 2 nappal előtte).
export function reminderPush(userId: string, event: MailEvent, daysLeft: number): PushItem {
  return {
    userId,
    key: `reminder:${event.id}:${daysLeft}`,
    message: {
      title: `Jössz? ${daysLeft === 2 ? "Két nap múlva" : "Egy hét múlva"}: ${event.title}`,
      body: `${event.boatName}: ${eventLine(event)}. A kapitány a válaszodra vár.`,
      url: `/csapataim?hajo=${encodeURIComponent(event.boatId)}`,
    },
  }
}

// A jelentkező (nem csapattag) a hirdetés levelét kapja az esemény változásáról (lib/listing-letters.ts); push csak akkor
// megy mellé, ha a régi vagy az új nap 3 napon belül van, mint a csapat sürgős levelénél. Állapotonként egyszer.
export function listingChangePush(userId: string, change: ListingChange, todayKey: string): PushItem | null {
  const soon = [change.before.startDate, change.now?.startDate].some((day) => day && day >= todayKey && daysBetween(todayKey, day) <= URGENT_DAYS)
  if (!soon) return null
  const state = change.now ? `${change.now.startDate}|${change.now.endDate}|${change.now.location}` : "elmarad"
  const { listing } = change
  return {
    userId,
    key: `listing-change:${change.applicationId}:${createHash("sha256").update(state).digest("hex").slice(0, 12)}`,
    message: change.now
      ? {
          title: `Változott: ${listing.title}`,
          body: `${listing.boatName}: ${[change.now.startDate ? formatEventDays(change.now.startDate, change.now.endDate) : null, change.now.location].filter(Boolean).join(" · ")}`,
          url: listingPath(listing),
        }
      : { title: `Elmarad: ${listing.title}`, body: `${listing.boatName}: a kapitány lemondta. Nincs vele teendőd.`, url: listingPath(listing) },
  }
}
