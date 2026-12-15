import type { SupabaseClient } from "@supabase/supabase-js"
import { isAdVisibleByDate } from "@/lib/ad-visibility"
import { crewRoleLabel, normalizeCrewRole } from "@/lib/crew-roles"
import { budapestDateKey, weekdayName } from "@/lib/event-format"
import { LEVELS, type Level } from "@/lib/profile-completion"

// A kezdőlapok "Most keresnek legénységet" listája. A vendég kezdőlapját a szerver is kirajzolja ezzel.

export type OpenListing = {
  id: string
  title: string
  location: string
  dateText: string
  roles: string[]
  roleKeys: string[]
  beginner: boolean
  // A hirdetés szintje. Az űrlapon csak a „Kezdőbarát” jelölő van, a többi hirdetés haladó szintű; a régi, szint
  // nélküli hirdetés is az.
  level: Level
  crewNeeded: number | null
  boatName: string
  boatType: string
  imageUrl: string | null
}

type BoatEmbed = { name: string | null; type: string | null; image_url: string | null; original_image_url: string | null }

const MONTHS = ["jan.", "febr.", "márc.", "ápr.", "máj.", "jún.", "júl.", "aug.", "szept.", "okt.", "nov.", "dec."]
const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})/

function parseDay(value: string | null) {
  const match = value ? DATE_KEY.exec(value) : null
  if (!match) return null
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { key: match[0], year: Number(match[1]), month, day: Number(match[3]) }
}

// Egy nap röviden, hét napja nélkül: "dec. 2.", más évben "2025. dec. 2.". A feladás ideje a Szabad helyeken.
export function formatShortDay(dateKey: string, now = new Date()) {
  const day = parseDay(dateKey)
  if (!day) return ""
  const thisYear = Number(budapestDateKey(now).slice(0, 4))
  return `${day.year === thisYear ? "" : `${day.year}. `}${MONTHS[day.month - 1]} ${day.day}.`
}

// A hirdetés időpontja olvasható formában a valódi dátumokból; a Szabad helyek lista és a kezdőlap ajánlója is ezt
// használja. Rövid hónapnév, az idei (budapesti) évet elhagyjuk: "máj. 8., szombat", "máj. 20–23.",
// "máj. 30. – jún. 2."; más évben "2028. jan. 15.". Dátum nélkül a kapitány által beírt szöveg marad. A dátumok
// naptári napok, ezért nincs időzónás számolás, így a szerver és a böngésző ugyanazt adja.
export function formatListingDate(startDate: string | null, endDate: string | null, fallback: string, now = new Date()) {
  const start = parseDay(startDate)
  if (!start) return fallback
  const parsedEnd = parseDay(endDate)
  const end = parsedEnd && parsedEnd.key !== start.key ? parsedEnd : null
  const thisYear = Number(budapestDateKey(now).slice(0, 4))
  const year = (day: { year: number }) => (day.year === thisYear ? "" : `${day.year}. `)
  if (!end) {
    const text = `${year(start)}${MONTHS[start.month - 1]} ${start.day}.`
    return start.year === thisYear ? `${text}, ${weekdayName(start.key)}` : text
  }
  if (start.year === end.year && start.month === end.month) {
    return `${year(start)}${MONTHS[start.month - 1]} ${start.day}–${end.day}.`
  }
  // Az évet a második fele csak akkor kapja meg, ha más évre esik.
  const endYear = start.year === end.year ? "" : year(end) || `${end.year}. `
  return `${year(start)}${MONTHS[start.month - 1]} ${start.day}. – ${endYear}${MONTHS[end.month - 1]} ${end.day}.`
}

function listingLevel(value: unknown): Level {
  return (LEVELS as readonly unknown[]).includes(value) ? (value as Level) : "halado"
}

// A matróz a saját szintjéig jelentkezhet: a kezdő a kezdőbarát helyekre, a haladó a haladó szintűekre is, a profi
// mindenhova. null: nincs szűrés (vendég, kapitány, vagy nincs megadva a szint).
export function listingLevelsFor(level: Level | null): Level[] | null {
  if (!level || level === "profi") return null
  return LEVELS.slice(0, LEVELS.indexOf(level) + 1)
}

// Elöl a matróz szintjének megfelelő hirdetések, utánuk a hozzá egyre kevésbé illők; egy szinten belül marad a
// beérkezés sorrendje.
export function sortForLevel<T extends { level: Level }>(listings: T[], level: Level | null): T[] {
  if (!level) return listings
  const distance = (item: T) => Math.abs(LEVELS.indexOf(item.level) - LEVELS.indexOf(level))
  return listings.map((item, index) => ({ item, index })).sort((a, b) => distance(a.item) - distance(b.item) || a.index - b.index).map(({ item }) => item)
}

// Más hajók friss hirdetései; userId-nál kihagyja a sajátjait, a már megpályázottakat és a csapatai hajóiét. level: a
// matróz szintje, ehhez illő hirdetések jönnek, elöl a pontosan illők. Hibánál null.
export async function loadOpenListings(client: SupabaseClient, { userId, level = null }: { userId: string | null; level?: Level | null }): Promise<OpenListing[] | null> {
  let query = client
    .from("ads")
    .select("id, user_id, boat_id, title, location, date_text, positions, crew_needed, experience_level, commitment, start_date, end_date, boat:boats(name, type, image_url, original_image_url)")
    .eq("is_active", true)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false })
    .limit(40)
  const allowed = listingLevelsFor(level)
  // A szint nélküli régi hirdetés haladó szintűnek számít.
  if (allowed) query = allowed.includes("halado") ? query.or(`experience_level.is.null,experience_level.in.(${allowed.join(",")})`) : query.in("experience_level", allowed)
  if (userId) query = query.neq("user_id", userId)

  const [adsResult, ownApplicationsResult, membershipsResult] = await Promise.all([
    query,
    userId ? client.from("applications").select("ad_id").eq("user_id", userId) : Promise.resolve({ data: [], error: null }),
    userId ? client.from("boat_team_members").select("boat_id").eq("user_id", userId).eq("status", "active") : Promise.resolve({ data: [], error: null }),
  ])

  const queryError = adsResult.error ?? ownApplicationsResult.error ?? membershipsResult.error
  if (queryError) {
    console.error("Szabad helyek lekérdezési hiba:", queryError)
    return null
  }

  const appliedAdIds = new Set((ownApplicationsResult.data ?? []).map((row: { ad_id: string }) => String(row.ad_id)))
  // Ahol már csapattag, azt a hajót nem ajánljuk: annak eseményei a saját listáiban vannak.
  const teamBoatIds = new Set((membershipsResult.data ?? []).map((row: { boat_id: string }) => String(row.boat_id)))
  const listings = (adsResult.data ?? [])
    .filter((ad) => isAdVisibleByDate(ad) && !appliedAdIds.has(String(ad.id)) && !teamBoatIds.has(String(ad.boat_id)))
    .map((ad) => {
      const boat = (Array.isArray(ad.boat) ? ad.boat[0] : ad.boat) as BoatEmbed | null | undefined
      const positions = (ad.positions as unknown[] | null) ?? []
      return {
        id: String(ad.id),
        title: (ad.title as string) || "Hirdetés",
        location: (ad.location as string) || "",
        dateText: formatListingDate(ad.start_date as string | null, ad.end_date as string | null, (ad.date_text as string) || ""),
        roles: positions.map((position) => crewRoleLabel(position)),
        roleKeys: positions.map((position) => normalizeCrewRole(position)).filter((key): key is string => Boolean(key)),
        beginner: ad.experience_level === "kezdo",
        level: listingLevel(ad.experience_level),
        crewNeeded: typeof ad.crew_needed === "number" ? ad.crew_needed : null,
        boatName: boat?.name ?? "Hajó",
        boatType: boat?.type ?? "",
        imageUrl: boat?.image_url ?? boat?.original_image_url ?? null,
      }
    })
  return sortForLevel(listings, level)
}
