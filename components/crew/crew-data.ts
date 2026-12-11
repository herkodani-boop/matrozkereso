"use client"

import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { getTodayKey } from "@/components/captain-home/use-captain-home-data"
import type { CaptainTold } from "@/lib/attendance-letters"
import { eventNote } from "@/lib/event-format"
import { LEVELS, type Level } from "@/lib/profile-completion"

// A legénység-oldal adatai: események a nem saját hajókon, a csapatok, a meghívók és a profil állapota.
// A kapitányi kezdőlap "Más hajókon" kivonata és a matróz kezdőlap ugyanezekből dolgozik.

export type OtherBoatEvent = {
  id: string
  boatId: string
  title: string
  type: string
  startDate: string
  endDate: string | null
  meetingTime: string | null
  location: string
  note: string
  boatName: string
  // confirmed: megy; declined: nem megy; open: még nem válaszolt.
  answer: "confirmed" | "declined" | "open"
}

export type CrewTeam = {
  boatId: string
  name: string
  type: string
  harbor: string
  imageUrl: string | null
  captainName: string
  // A hajó jelölőszíne a listákban; több csapatnál ebből látszik, melyik esemény melyik hajóé.
  color: string
}

type EventRow = {
  id: string
  title: string | null
  type: string | null
  start_date: string
  end_date: string | null
  meeting_time?: string | null
  location: string | null
  notes?: string | null
  boat_id: string
  boat: { name: string | null } | { name: string | null }[] | null
}

const EVENTS_LIMIT = 40
const BOAT_COLORS = ["var(--brand-ink)", "#3e8fa8", "#e8833a", "#7a5cc2", "#2f8f5b"]

export function boatColor(index: number) {
  return BOAT_COLORS[index % BOAT_COLORS.length]
}

// A más hajók eseményei a saját válasz szerint; a "pending" és az "unset" is még meg nem válaszolt.
export function toOtherBoatEvents(rows: EventRow[], answers: Map<string, string>): OtherBoatEvent[] {
  return rows
    .map((row) => {
      const boat = Array.isArray(row.boat) ? row.boat[0] ?? null : row.boat
      const status = answers.get(String(row.id))
      return {
        id: String(row.id),
        boatId: String(row.boat_id),
        title: row.title || "Esemény",
        type: row.type || "",
        startDate: row.start_date,
        endDate: row.end_date,
        meetingTime: row.meeting_time ?? null,
        location: row.location || "",
        note: eventNote(row.notes),
        boatName: boat?.name || "Hajó",
        answer: status === "confirmed" ? "confirmed" : status === "declined" ? "declined" : "open",
      } satisfies OtherBoatEvent
    })
    .sort((first, second) => first.startDate.localeCompare(second.startDate))
}

type CrewDataState = { status: "loading" | "ready" | "error"; events: OtherBoatEvent[]; teams: CrewTeam[] }

const CREW_DATA_CHANGED = "matrozkereso:crew-data-changed"

// Válasz vagy kilépés után szól a többi nézetnek (pl. a fejléc számlálójának), hogy töltsön újra.
export function notifyCrewDataChanged() {
  window.dispatchEvent(new Event(CREW_DATA_CHANGED))
}

// Az aktív csapataim eseményei a nem saját hajókon, a saját válaszommal. Csak csapattag válaszolhat,
// ezért egy korábbi csapat eseményei (ahol még megvan a régi válaszom) nem jelennek meg.
// A refreshKey változásakor újratölt (pl. a fejléc oldalváltáskor).
export function useCrewData(userId: string | null, refreshKey: unknown = null) {
  const [state, setState] = useState<CrewDataState>({ status: "loading", events: [], teams: [] })
  const [changeKey, setChangeKey] = useState(0)

  useEffect(() => {
    const bump = () => setChangeKey((key) => key + 1)
    window.addEventListener(CREW_DATA_CHANGED, bump)
    return () => window.removeEventListener(CREW_DATA_CHANGED, bump)
  }, [])

  useEffect(() => {
    if (!userId) return
    let active = true

    const load = async () => {
      const today = getTodayKey()
      const [boatsResult, membershipsResult, answersResult] = await Promise.all([
        supabase.from("boats").select("id").eq("user_id", userId),
        supabase.from("boat_team_members").select("boat_id").eq("user_id", userId).eq("status", "active"),
        supabase.from("boat_event_attendees").select("event_id, status").eq("user_id", userId),
      ])
      const firstError = boatsResult.error ?? membershipsResult.error ?? answersResult.error
      if (firstError) throw firstError

      const ownBoatIds = new Set((boatsResult.data ?? []).map((row) => String(row.id)))
      const teamBoatIds = (membershipsResult.data ?? []).map((row) => String(row.boat_id)).filter((id) => !ownBoatIds.has(id))
      const answers = new Map((answersResult.data ?? []).map((row) => [String(row.event_id), String(row.status)]))
      const columns = "id, title, type, start_date, end_date, meeting_time, location, notes, boat_id, boat:boats(name)"
      const upcoming = `end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`

      const [teamEventsResult, teamBoatsResult] = await Promise.all([
        teamBoatIds.length > 0
          ? supabase.from("boat_events").select(columns).in("boat_id", teamBoatIds).or(upcoming).order("start_date").limit(EVENTS_LIMIT)
          : Promise.resolve({ data: [] as EventRow[], error: null }),
        teamBoatIds.length > 0
          ? supabase.from("boats").select("id, name, type, harbor, image_url, original_image_url, user_id").in("id", teamBoatIds)
          : Promise.resolve({ data: [] as { id: string; name: string | null; type: string | null; harbor: string | null; image_url: string | null; original_image_url: string | null; user_id: string }[], error: null }),
      ])
      const secondError = teamEventsResult.error ?? teamBoatsResult.error
      if (secondError) throw secondError

      const captainIds = Array.from(new Set((teamBoatsResult.data ?? []).map((boat) => String(boat.user_id))))
      // A kapitányok neve kiegészítő adat: ha nem jön meg, a csapatlista név nélkül is működik.
      const captains = await loadCrewPeople(captainIds).catch((error) => {
        console.error("Kapitányok nevének lekérdezési hiba:", error)
        return new Map<string, CrewPerson>()
      })
      const captainName = new Map(Array.from(captains.values()).map((person) => [person.id, person.name]))

      const teams: CrewTeam[] = (teamBoatsResult.data ?? [])
        .map((boat) => ({
          boatId: String(boat.id),
          name: boat.name || "Hajó",
          type: boat.type || "",
          harbor: boat.harbor || "",
          imageUrl: boat.image_url ?? boat.original_image_url ?? null,
          captainName: captainName.get(String(boat.user_id)) || "",
          color: "",
        }))
        .sort((first, second) => first.name.localeCompare(second.name, "hu"))
        .map((team, index) => ({ ...team, color: boatColor(index) }))

      return { events: toOtherBoatEvents((teamEventsResult.data ?? []) as EventRow[], answers), teams }
    }

    load()
      .then(({ events, teams }) => {
        if (active) setState({ status: "ready", events, teams })
      })
      .catch((error) => {
        console.error("Más hajók eseményeinek betöltési hiba:", error)
        if (active) setState({ status: "error", events: [], teams: [] })
      })

    return () => {
      active = false
    }
  }, [userId, refreshKey, changeKey])

  const setAnswer = useCallback((eventId: string, answer: OtherBoatEvent["answer"]) =>
    setState((previous) => ({
      ...previous,
      events: previous.events.map((event) => (event.id === eventId ? { ...event, answer } : event)),
    })), [])

  return { ...state, setAnswer }
}

export type CrewPerson = { id: string; name: string; avatarUrl: string | null }

// Nevek és profilképek a szerveren át: a users tábla RLS-e miatt a matróz közvetlenül nem látja
// a kapitány és a csapattársak profilját.
export async function loadCrewPeople(userIds: string[]): Promise<Map<string, CrewPerson>> {
  const unique = Array.from(new Set(userIds.filter(Boolean)))
  if (unique.length === 0) return new Map()
  const response = await authorizedFetch("/api/crew/people", { method: "POST", body: JSON.stringify({ userIds: unique }) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = (await response.json()) as { people?: CrewPerson[] }
  return new Map((data.people ?? []).map((person) => [person.id, person]))
}

export async function authorizedFetch(url: string, init: RequestInit = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error("Ehhez be kell jelentkezned.")
  return fetch(url, {
    ...init,
    headers: { ...(init.headers ?? {}), "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
  })
}

// Részvételi válasz egy eseményre ("unset": visszavonás); a hibaüzenetet a hívó jeleníti meg. Visszaadja, honnan
// tudja meg a kapitány.
export async function respondToEvent(eventId: string, status: "confirmed" | "declined" | "unset"): Promise<CaptainTold> {
  const response = await authorizedFetch("/api/events/respond", { method: "POST", body: JSON.stringify({ eventId, status }) })
  const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; told?: CaptainTold }
  if (!response.ok || !result.ok) throw new Error(result.error || "A válaszod mentése nem sikerült.")
  return result.told ?? "site"
}

export type TeamInvitation = {
  token: string
  createdAt: string
  inviterName: string
  boat: { id: string; name: string; type: string; harbor: string; imageUrl: string | null; crewCount: number }
  upcomingEvents: { id: string; title: string; type: string; startDate: string; endDate: string | null; location: string }[]
}

// A meghívó linkről indított kérés, amelyről a kapitány még nem döntött.
export type PendingJoin = { id: string; boatId: string; boatName: string; imageUrl: string | null }

export function useInvitations(userId: string | null) {
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; invitations: TeamInvitation[]; requests: PendingJoin[] }>({
    status: "loading",
    invitations: [],
    requests: [],
  })

  useEffect(() => {
    if (!userId) return
    let active = true
    authorizedFetch("/api/boat-team/my-invitations")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .then((data: { invitations?: TeamInvitation[]; requests?: PendingJoin[] }) => {
        if (active) setState({ status: "ready", invitations: data.invitations ?? [], requests: data.requests ?? [] })
      })
      .catch((error) => {
        console.error("Meghívók betöltési hiba:", error)
        if (active) setState({ status: "error", invitations: [], requests: [] })
      })
    return () => {
      active = false
    }
  }, [userId])

  const remove = useCallback((token: string) =>
    setState((previous) => ({ ...previous, invitations: previous.invitations.filter((row) => row.token !== token) })), [])

  return { ...state, remove }
}

// name, phone, level: mi hiányzik a profilból; experience: a megadott szint (kezdő, haladó, profi).
export type ProfileGaps = { name: boolean; phone: boolean; level: boolean; experience: Level | null }

// Ami a jelentkezéshez és a kapitánnyal való kapcsolathoz hiányzik a profilból, és a matróz szintje: a kezdőlap ehhez
// választja a hirdetéseket. loaded: lefutott a lekérdezés (hibánál is), addig a szint még nem ismert.
export function useProfile(userId: string | null) {
  const [state, setState] = useState<{ gaps: ProfileGaps | null; loaded: boolean }>({ gaps: null, loaded: false })

  useEffect(() => {
    if (!userId) return
    let active = true
    supabase
      .from("users")
      .select("full_name, phone, level")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return
        if (error || !data) {
          if (error) console.error("Profil lekérdezési hiba:", error)
          setState({ gaps: null, loaded: true })
          return
        }
        setState({
          gaps: {
            name: !String(data.full_name ?? "").trim(),
            phone: !String(data.phone ?? "").trim(),
            level: !String(data.level ?? "").trim(),
            experience: (LEVELS as readonly unknown[]).includes(data.level) ? (data.level as Level) : null,
          },
          loaded: true,
        })
      })
    return () => {
      active = false
    }
  }, [userId])

  return state
}

export function useProfileGaps(userId: string | null) {
  return useProfile(userId).gaps
}
