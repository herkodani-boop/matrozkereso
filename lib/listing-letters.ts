import { after } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { adLastDay } from "@/lib/ad-visibility"
import { firstRow } from "@/lib/api-request"
import { claimEmailQuota } from "@/lib/email-quota"
import { budapestDateKey } from "@/lib/event-format"
import { renderListingChange, type ListingChange, type ListingFacts } from "@/lib/listing-mail"
import { sendMails } from "@/lib/mailer"
import { sendPushes } from "@/lib/push"
import { listingChangePush } from "@/lib/push-messages"
import { loadPeople, selectAll, selectByIds } from "@/lib/team-mail-data"

// Levél a jelentkezőknek, ha a hirdetésük napja vagy helyszíne változik, vagy az eseménye elmarad. A hirdetést az
// adatbázis igazítja az eseményhez (listing-follows-event-migration.sql); hogy a jelentkező mit tud róla, azt az
// applications.known_facts őrzi. Ha ez eltér a hirdetés mostani adataitól, levél kell. A levél fél perccel a mentés
// után megy, ami valamiért kimaradt, azt az esti futás pótolja (lib/daily-job.ts).

// Ennyit várunk: a félreütött napot a kapitány közben kijavíthatja, és akkor nincs miről írni.
const UNDO_MS = 30_000
// Ennél régebbi változásról már nem írunk.
const NEWS_MS = 7 * 86_400_000

export type KnownFacts = { start_date?: string | null; end_date?: string | null; location?: string | null; cancelled?: boolean }

export type ChangedAd = {
  id: string
  user_id: string
  boat_id: string
  event_id: string | null
  title: string | null
  commitment: string | null
  start_date: string | null
  end_date: string | null
  location: string | null
  is_active: boolean
  is_deleted: boolean
  deletion_reason: string | null
  cancelled_at: string | null
  boat: { name: string | null; is_deleted: boolean } | { name: string | null; is_deleted: boolean }[] | null
}

export type ApplicationRow = { id: string; ad_id: string; user_id: string; status: "pending" | "accepted"; known_facts: KnownFacts | null }

type News = { application: ApplicationRow; captainId: string; next: KnownFacts; change: ListingChange }
type Found = { letters: News[]; silent: { application: ApplicationRow; next: KnownFacts }[] }

const place = (value: string | null | undefined) => value?.trim() ?? ""

function sameFacts(first: KnownFacts, second: KnownFacts) {
  if (first.cancelled || second.cancelled) return Boolean(first.cancelled) === Boolean(second.cancelled)
  return (first.start_date ?? null) === (second.start_date ?? null) && (first.end_date ?? null) === (second.end_date ?? null) && place(first.location) === place(second.location)
}

function toFacts(known: KnownFacts): ListingFacts {
  return { startDate: known.start_date ?? null, endDate: known.end_date ?? null, location: place(known.location) }
}

// Törölt hajóról és hirdetésről nem írunk, kivéve, ha a kapitány a hajóját törölte (owner_soft_delete_boat): akkor a
// hirdetés is törölt, de előtte elmaradtnak jelöltük, és erről a jelentkezőnek tudnia kell.
function isSilenced(ad: ChangedAd, boatDeleted: boolean) {
  const boatDeletedByCaptain = boatDeleted && ad.is_deleted && ad.deletion_reason === "owner" && ad.cancelled_at !== null
  return (boatDeleted || ad.is_deleted) && !boatDeletedByCaptain
}

// Kinek kell írni. told: akik az esemény változásáról a csapat levelét kapják ("hirdetés:felhasználó"). Nekik, az
// elmúlt alkalmaknál és a lezárt hirdetés el nem bírált jelentkezőinek nem írunk, csak megjegyezzük az új állapotot.
export function findListingNews(ads: ChangedAd[], applications: ApplicationRow[], told: Set<string>, todayKey: string): Found {
  const found: Found = { letters: [], silent: [] }
  const adById = new Map(ads.map((ad) => [ad.id, ad]))
  for (const application of applications) {
    const ad = adById.get(application.ad_id)
    const boat = firstRow(ad?.boat)
    const known = application.known_facts
    if (!ad || !boat || isSilenced(ad, boat.is_deleted) || !known || known.cancelled) continue
    const next: KnownFacts = ad.cancelled_at ? { cancelled: true } : { start_date: ad.start_date, end_date: ad.end_date, location: ad.location }
    if (sameFacts(known, next)) continue

    const lastDay = adLastDay(ad.cancelled_at ? { commitment: ad.commitment, start_date: known.start_date, end_date: known.end_date } : ad)
    const undecided = !ad.is_active && !ad.cancelled_at && application.status === "pending"
    if (undecided || told.has(`${ad.id}:${application.user_id}`) || (lastDay !== null && lastDay < todayKey)) {
      found.silent.push({ application, next })
      continue
    }
    found.letters.push({
      application,
      captainId: ad.user_id,
      next,
      change: {
        applicationId: application.id,
        status: application.status,
        listing: { id: ad.id, title: ad.title?.trim() || "Hirdetés", commitment: ad.commitment, boatName: boat.name?.trim() || "Hajó" },
        before: toFacts(known),
        now: ad.cancelled_at ? null : toFacts(next),
      },
    })
  }
  return found
}

async function loadNews(adminClient: SupabaseClient, boatId: string | null): Promise<Found> {
  const since = new Date(Date.now() - NEWS_MS).toISOString()
  const ads = await selectAll<ChangedAd>((from, to) => {
    const query = adminClient
      .from("ads")
      .select("id, user_id, boat_id, event_id, title, commitment, start_date, end_date, location, is_active, is_deleted, deletion_reason, cancelled_at, boat:boats(name, is_deleted)")
      .or("is_deleted.eq.false,and(deletion_reason.eq.owner,cancelled_at.not.is.null)")
      .gte("facts_changed_at", since)
      .order("id")
      .range(from, to)
    return boatId ? query.eq("boat_id", boatId) : query
  })
  if (ads.length === 0) return { letters: [], silent: [] }

  const withEvent = ads.filter((ad) => ad.event_id !== null)
  const [applications, attendees, members] = await Promise.all([
    selectByIds<ApplicationRow>(ads.map((ad) => ad.id), (chunk, from, to) =>
      adminClient.from("applications").select("id, ad_id, user_id, status, known_facts").in("ad_id", chunk).in("status", ["pending", "accepted"]).order("id").range(from, to)),
    selectByIds<{ event_id: string; user_id: string }>(withEvent.map((ad) => ad.event_id as string), (chunk, from, to) =>
      adminClient.from("boat_event_attendees").select("event_id, user_id").in("event_id", chunk).order("id").range(from, to)),
    selectByIds<{ boat_id: string; user_id: string | null }>(withEvent.map((ad) => ad.boat_id), (chunk, from, to) =>
      adminClient.from("boat_team_members").select("boat_id, user_id").in("boat_id", chunk).eq("status", "active").order("id").range(from, to)),
  ])
  const told = new Set<string>()
  for (const ad of withEvent) {
    for (const row of attendees) if (row.event_id === ad.event_id) told.add(`${ad.id}:${row.user_id}`)
    for (const row of members) if (row.boat_id === ad.boat_id) told.add(`${ad.id}:${row.user_id}`)
  }
  return findListingNews(ads, applications, told, budapestDateKey())
}

// Átírja, mit tud a jelentkező, de csak ha közben más nem írta át: két összeérő küldésből így is egy levél lesz.
async function setKnown(adminClient: SupabaseClient, applicationId: string, from: KnownFacts | null, to: KnownFacts | null) {
  const { data, error } = await adminClient.from("applications").update({ known_facts: to }).eq("id", applicationId).eq("known_facts", JSON.stringify(from)).select("id")
  if (error) throw error
  return (data ?? []).length > 0
}

// boatId nélkül minden hajó elmaradt leveleit elküldi. Visszaadja, hány ment el; hibát nem dob.
export async function sendListingLetters(adminClient: SupabaseClient, boatId: string | null = null): Promise<number> {
  try {
    const { letters, silent } = await loadNews(adminClient, boatId)
    for (const { application, next } of silent) await setKnown(adminClient, application.id, application.known_facts, next)
    if (letters.length === 0) return 0

    const people = await loadPeople(adminClient, letters.map(({ application }) => application.user_id))
    let sentCount = 0
    for (const captainId of new Set(letters.map((news) => news.captainId))) {
      const claimed: News[] = []
      for (const news of letters) {
        if (news.captainId === captainId && people.has(news.application.user_id) && (await setKnown(adminClient, news.application.id, news.application.known_facts, news.next))) claimed.push(news)
      }
      if (claimed.length === 0) continue
      // A telefonos appba a levéltől függetlenül (a levélkeret nem köti); ugyanarról az állapotról egyszer.
      const todayKey = budapestDateKey()
      await sendPushes(adminClient, claimed.flatMap(({ application, change }) => listingChangePush(application.user_id, change, todayKey) ?? []))
      const allowed = await claimEmailQuota(adminClient, captainId, "listing-change", claimed.length)
      const sent = allowed
        ? await sendMails(claimed.map(({ application, change }) => {
            const person = people.get(application.user_id)!
            return { to: person.email, ...renderListingChange(person, change) }
          }))
        : claimed.map(() => false)
      // Ami nem ment el, azt az esti futás újra megpróbálja.
      for (const [index, news] of claimed.entries()) if (!sent[index]) await setKnown(adminClient, news.application.id, news.next, news.application.known_facts)
      sentCount += sent.filter(Boolean).length
    }
    return sentCount
  } catch (error) {
    console.error("A jelentkezők levele nem ment el:", error)
    return 0
  }
}

// Mentés után hívandó. A levél a válasz visszaküldése után, külön indul; visszaadja, hány jelentkező kap.
export async function scheduleListingLetters(adminClient: SupabaseClient, boatId: string): Promise<number> {
  try {
    const { letters, silent } = await loadNews(adminClient, boatId)
    if (letters.length + silent.length === 0) return 0
    after(async () => {
      await new Promise((resolve) => setTimeout(resolve, UNDO_MS))
      await sendListingLetters(adminClient, boatId)
    })
    return letters.length
  } catch (error) {
    console.error("A jelentkezők levelének előkészítési hibája:", error)
    return 0
  }
}
