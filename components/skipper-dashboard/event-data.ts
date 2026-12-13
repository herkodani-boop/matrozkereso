import { supabase } from "@/lib/supabase"
import { authorizedFetch } from "@/components/crew/crew-data"
import { eventNote, nextDigestLabel } from "@/lib/event-format"
import type { EventItem, UserRow, BoatEventRow, AttendeeRow, Setter } from "@/components/skipper-dashboard/types"
import { resolveAvatarUrl, formatEventDate, getTodayKey } from "@/components/skipper-dashboard/format-utils"
import { applicantsToldText } from "@/components/skipper-dashboard/listings"

// A mentés után szól a szervernek: ha közeli az esemény, a csapat azonnal levelet kap, és ha más lett a nap vagy a
// helyszín, a hirdetésére jelentkezők is. Visszaadja, mit mondjunk a kapitánynak. A mentés ettől függetlenül kész, ezért
// hibát nem dob.
export async function notifyTeam(boatId: string, crewCount: number): Promise<string> {
  const later = crewCount > 0 ? `A csapat a ${nextDigestLabel()} levélben értesül róla.` : ""
  try {
    const response = await authorizedFetch("/api/events/notify", { method: "POST", body: JSON.stringify({ boatId }) })
    const result = (await response.json().catch(() => ({}))) as { ok?: boolean; urgent?: boolean; sent?: number; applicants?: number }
    if (!response.ok || !result.ok) return later
    const team = result.sent ? `Levelet küldtünk róla: ${result.sent} fő.` : result.urgent ? "" : later
    return [team, applicantsToldText(result.applicants ?? 0, team !== "")].filter(Boolean).join(" ")
  } catch (error) {
    console.error("A csapat értesítési hibája:", error)
    return later
  }
}

// Upsert helyett: a hitelesített szerepnek csak a status oszlopra van UPDATE joga, az upsert
// ON CONFLICT DO UPDATE ága viszont az event_id és user_id oszlopot is írná, ezért mindig elutasítás lenne.
export async function saveEventAttendeeStatus(eventId: string, userId: string, status: "confirmed" | "pending" | "declined" | "unset") {
  const updateStatus = () =>
    supabase
      .from("boat_event_attendees")
      .update({ status })
      .eq("event_id", eventId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle()

  const updated = await updateStatus()
  if (updated.error || updated.data) return updated

  const inserted = await supabase
    .from("boat_event_attendees")
    .insert({ event_id: eventId, user_id: userId, status })
    .select("id")
    .maybeSingle()

  // Ha közben más létrehozta a sort, a státuszt frissítjük.
  return inserted.error?.code === "23505" ? updateStatus() : inserted
}

export async function buildEventItems(rows: BoatEventRow[], userId: string) {
  const mappedEvents: EventItem[] = rows.map((row) => {
    const type = row.type === "Edzés" || row.type === "Verseny" || row.type === "Egyéb" ? row.type : "Egyéb"
    const startDate = row.start_date ? String(row.start_date) : ""
    const endDate = row.end_date ? String(row.end_date) : ""
    const oneDay = Boolean(row.is_one_day)
    const dateValue = oneDay ? formatEventDate(startDate) : `${formatEventDate(startDate)} – ${formatEventDate(endDate)}`

    return {
      id: String(row.id),
      title: row.title,
      date: dateValue,
      location: row.location,
      type,
      details: eventNote(row.notes),
      startDate,
      endDate,
      meetingTime: row.meeting_time ?? null,
      oneDay,
      participants: [],
    }
  })

  const eventIds = mappedEvents.map((event) => event.id)
  if (eventIds.length === 0) return { items: mappedEvents, participantsFailed: false }

  const { data: attendeeRows, error: attendeeError } = await supabase
    .from("boat_event_attendees")
    .select("event_id, user_id, status")
    .in("event_id", eventIds)

  if (attendeeError) {
    console.error("Esemény résztvevők lekérdezési hiba:", attendeeError)
    return { items: mappedEvents, participantsFailed: true }
  }

  const userIds = Array.from(new Set((attendeeRows ?? []).map((row: AttendeeRow) => row.user_id).filter(Boolean)))
  const profilesByUserId = new Map<string, UserRow>()

  if (userIds.length > 0) {
    const { data: profileRows } = await supabase
      .from("visible_event_participant_profiles")
      .select("id, full_name, avatar_url")
      .in("id", userIds)

    ;(profileRows ?? []).forEach((profile: UserRow) => {
      if (profile?.id) {
        profilesByUserId.set(profile.id, profile)
      }
    })
  }

  const attendeesByEventId = new Map<string, EventItem["participants"]>()
  ;(attendeeRows ?? []).forEach((row: AttendeeRow) => {
    const profile = row.user_id ? profilesByUserId.get(row.user_id) : null
    const status: EventItem["participants"][number]["status"] = row.status === "pending" || row.status === "declined" || row.status === "confirmed" || row.status === "unset"
      ? row.status
      : "unset"
    const attendee = {
      userId: row.user_id ? String(row.user_id) : "",
      name: profile?.full_name || "Résztvevő",
      avatar: resolveAvatarUrl(profile),
      status,
      source: row.user_id && String(row.user_id) === userId ? "captain" as const : undefined,
    }

    const current = attendeesByEventId.get(String(row.event_id)) ?? []
    attendeesByEventId.set(String(row.event_id), [...current, attendee])
  })

  return {
    items: mappedEvents.map((event) => ({ ...event, participants: attendeesByEventId.get(event.id) ?? [] })),
    participantsFailed: false,
  }
}

export async function loadBoatEvents(
  boatId: string,
  userId: string,
  {
    setEventsLoadError,
    setShowPastEvents,
    setPastEventsFetched,
    setEvents,
    setPastEventsTotal,
  }: {
    setEventsLoadError: Setter<string | null>
    setShowPastEvents: Setter<boolean>
    setPastEventsFetched: Setter<number>
    setEvents: Setter<EventItem[]>
    setPastEventsTotal: Setter<number>
  },
) {
  setEventsLoadError(null)
  setShowPastEvents(false)
  setPastEventsFetched(0)
  const todayKey = getTodayKey()

  const [upcomingResult, pastCountResult] = await Promise.all([
    supabase
      .from("boat_events")
      .select("*")
      .eq("boat_id", boatId)
      .or(`end_date.gte.${todayKey},and(end_date.is.null,start_date.gte.${todayKey})`)
      .order("start_date", { ascending: true }),
    supabase
      .from("boat_events")
      .select("id", { count: "exact", head: true })
      .eq("boat_id", boatId)
      .or(`end_date.lt.${todayKey},and(end_date.is.null,start_date.lt.${todayKey})`),
  ])

  if (upcomingResult.error) {
    console.error("Események lekérdezési hiba:", upcomingResult.error)
    setEvents([])
    setPastEventsTotal(0)
    setEventsLoadError("Az eseményeket nem sikerült betölteni. Ellenőrizd a kapcsolatot, majd próbáld újra.")
    return
  }

  setPastEventsTotal(pastCountResult.count ?? 0)
  const { items, participantsFailed } = await buildEventItems(upcomingResult.data ?? [], userId)
  setEvents(items)
  if (participantsFailed) {
    setEventsLoadError("Az események betöltődtek, de a résztvevőket nem sikerült lekérni. Próbáld újra.")
  }
}
