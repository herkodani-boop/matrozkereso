"use client"

import { useState, type FormEvent } from "react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import { eventNote, placeName } from "@/lib/event-format"
import type { EventItem } from "@/components/skipper-dashboard/types"
import { isMatchingListingToEvent, formatEventDate, getTodayKey } from "@/components/skipper-dashboard/format-utils"
import { followEvent } from "@/components/skipper-dashboard/listings"
import { findProfanity, PROFANITY_ERROR } from "@/lib/profanity"
import { requestModeration } from "@/lib/moderation-client"
import { buildRaceNotes, type RaceCalendarEntry } from "@/lib/race-calendar"
import { notifyTeam } from "@/components/skipper-dashboard/event-data"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"

export const EMPTY_EVENT_FORM = {
  type: "Verseny" as EventItem["type"],
  title: "",
  startDate: "",
  endDate: "",
  meetingTime: "",
  // Kézzel főleg edzést és egyéb programot vesznek fel, ezek többnyire egynaposak; a versenynaptár a sajátját állítja be.
  oneDay: true,
  location: "",
  notes: "",
}

export function useEventActions(data: DashboardData, feedback: ActionFeedback, user: ReturnType<typeof useAuth>["user"]) {
  const {
    setActiveDashboardTab,
    listings,
    setListings,
    events,
    setEvents,
    setShowPastEvents,
    setPastEventsTotal,
    setPastEventsFetched,
    profile,
    boat,
    activeCrewCount,
  } = data
  const { setActionNotice, setActionError } = feedback

  const [expandedEventId, setExpandedEventId] = useState<string | null>(null)
  const [isNewEventModalOpen, setIsNewEventModalOpen] = useState(false)
  const [isEditEventModalOpen, setIsEditEventModalOpen] = useState(false)
  const [eventSaveMode, setEventSaveMode] = useState<"create" | "edit" | null>(null)
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [newEventForm, setNewEventForm] = useState(EMPTY_EVENT_FORM)
  const [isRaceCalendarOpen, setIsRaceCalendarOpen] = useState(false)
  const [selectedCalendarRace, setSelectedCalendarRace] = useState<RaceCalendarEntry | null>(null)
  const [editEventForm, setEditEventForm] = useState(EMPTY_EVENT_FORM)
  const [confirmEventDeleteId, setConfirmEventDeleteId] = useState<string | null>(null)
  const [eventErrors, setEventErrors] = useState<{
    title?: string
    startDate?: string
    endDate?: string
    location?: string
    submit?: string
  }>({})

  function openListingOf(eventId: string | null) {
    const event = events.find((item) => item.id === eventId)
    return event ? listings.find((listing) => !listing.isHistorical && isMatchingListingToEvent(listing, event)) : undefined
  }

  function applyRaceFromCalendar(race: RaceCalendarEntry) {
    // Az előzőleg választott verseny blokkját kivesszük, a kapitány saját megjegyzése marad.
    const previousRaceNotes = selectedCalendarRace ? buildRaceNotes(selectedCalendarRace) : null
    const raceNotes = buildRaceNotes(race)
    setNewEventForm((prev) => {
      const ownNotes = (previousRaceNotes ? prev.notes.replace(previousRaceNotes, "") : prev.notes).trim()
      return {
        ...prev,
        type: "Verseny",
        title: race.title,
        startDate: race.startDate,
        endDate: race.oneDay ? "" : race.endDate,
        oneDay: race.oneDay,
        location: race.location,
        notes: ownNotes ? `${ownNotes}\n\n${raceNotes}` : raceNotes,
      }
    })
    setEventErrors({})
    setSelectedCalendarRace(race)
    setIsRaceCalendarOpen(false)
  }

  function resetNewEventForm() {
    setIsRaceCalendarOpen(false)
    setSelectedCalendarRace(null)
    setEventErrors({})
    setNewEventForm(EMPTY_EVENT_FORM)
  }

  function clearEventError(field: "title" | "startDate" | "endDate" | "location") {
    setEventErrors((previous) => ({ ...previous, [field]: undefined }))
  }

  function openEditEventModal(event: EventItem) {
    setEventErrors({})
    setEditingEventId(event.id)
    setEditEventForm({
      type: event.type,
      title: event.title,
      startDate: event.startDate,
      endDate: event.endDate,
      meetingTime: event.meetingTime?.slice(0, 5) ?? "",
      oneDay: event.oneDay,
      location: event.location,
      notes: event.details,
    })
    setIsEditEventModalOpen(true)
  }

  // A mentés kész; a csapat levele a háttérben megy el, és utána egészíti ki a visszajelzést.
  function announceToTeam(message: string) {
    setActionNotice(message)
    if (!boat?.id) return
    void notifyTeam(boat.id, activeCrewCount).then((news) => {
      if (news) setActionNotice(`${message} ${news}`)
    })
  }

  async function handleCreateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEventErrors({})
    setActionError(null)

    const errors: typeof eventErrors = {}
    if (!boat?.id) {
      errors.submit = "Előbb hozzá kell adni a hajót, mielőtt eseményt mentesz."
    }

    if (!newEventForm.title.trim()) {
      errors.title = "Az esemény megnevezése kötelező."
    }

    if (!newEventForm.startDate) {
      errors.startDate = "Az esemény kezdő napja kötelező."
    }

    if (newEventForm.startDate && newEventForm.startDate < getTodayKey()) {
      errors.startDate = "Múltbeli esemény nem hozható létre."
    }

    if (!newEventForm.oneDay && !newEventForm.endDate) {
      errors.endDate = "Többnapos eseménynél az utolsó nap is kötelező."
    }

    if (!newEventForm.oneDay && newEventForm.endDate && newEventForm.endDate < newEventForm.startDate) {
      errors.endDate = "Az utolsó nap nem lehet korábbi, mint a kezdő nap."
    }

    if (!newEventForm.location.trim()) {
      errors.location = "A helyszín megadása kötelező."
    }
    // A legdurvább szavakat mentés előtt megállítjuk (lib/profanity.ts); a többit Claude nézi meg utólag.
    if (findProfanity(newEventForm.title)) errors.title = PROFANITY_ERROR
    if (findProfanity(newEventForm.location)) errors.location = PROFANITY_ERROR
    if (findProfanity(newEventForm.notes)) errors.submit = "A megjegyzésben nem megengedett szó van. Kérlek, fogalmazd át."

    if (Object.keys(errors).length > 0) {
      setEventErrors(errors)
      return
    }
    if (!boat?.id) {
      setEventErrors({ submit: "Előbb hozzá kell adni a hajót, mielőtt eseményt mentesz." })
      return
    }

    const payload = {
      boat_id: boat.id,
      title: newEventForm.title.trim(),
      type: newEventForm.type,
      start_date: newEventForm.startDate,
      end_date: newEventForm.oneDay ? null : newEventForm.endDate || null,
      meeting_time: newEventForm.meetingTime || null,
      is_one_day: newEventForm.oneDay,
      location: placeName(newEventForm.location),
      notes: newEventForm.notes.trim(),
    }

    if (eventSaveMode) return
    setEventSaveMode("create")
    try {
      const { data, error } = await supabase.from("boat_events").insert(payload).select().single()

      if (error) {
        console.error("Esemény mentési hiba:", error)
        setEventErrors({ submit: "Az esemény mentése nem sikerült." })
        return
      }
      requestModeration("event", data?.id ? String(data.id) : null)

      const formattedDate = payload.is_one_day
        ? formatEventDate(payload.start_date)
        : `${formatEventDate(payload.start_date)} – ${formatEventDate(payload.end_date)}`

      const createdItem: EventItem = {
        id: String(data?.id ?? `event-${Date.now()}`),
        title: data?.title ?? payload.title,
        date: formattedDate,
        location: data?.location ?? payload.location,
        type: (data?.type === "Verseny" || data?.type === "Edzés" || data?.type === "Egyéb") ? data.type : payload.type,
        details: eventNote(data?.notes ?? payload.notes),
        meetingTime: data?.meeting_time ?? payload.meeting_time,
        startDate: String(data?.start_date ?? payload.start_date),
        endDate: data?.end_date ? String(data.end_date) : (payload.end_date ? String(payload.end_date) : ""),
        oneDay: Boolean(data?.is_one_day ?? payload.is_one_day),
        participants: user ? [{
          userId: user.id,
          name: profile?.full_name || user.user_metadata?.full_name || user.email || "Kapitány",
          avatar: profile?.avatar_url || "/placeholder.svg",
          status: "confirmed",
          source: "captain",
        }] : [],
      }

      const todayKey = getTodayKey()
      const isUpcoming = (item: EventItem) => (item.endDate || item.startDate) >= todayKey
      setEvents((prev) => [createdItem, ...prev].sort((first, second) => {
        if (isUpcoming(first) !== isUpcoming(second)) return isUpcoming(first) ? -1 : 1
        return isUpcoming(first)
          ? first.startDate.localeCompare(second.startDate)
          : second.startDate.localeCompare(first.startDate)
      }))
      setExpandedEventId(createdItem.id)
      if (!isUpcoming(createdItem)) {
        setPastEventsTotal((total) => total + 1)
        setShowPastEvents(true)
      }
      setActiveDashboardTab("events")
      setIsNewEventModalOpen(false)
      resetNewEventForm()
      announceToTeam("Az új esemény hozzáadva.")
    } catch (error) {
      console.error("Esemény mentési hiba:", error)
      setEventErrors({ submit: "Az esemény mentése nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra." })
    } finally {
      setEventSaveMode(null)
    }
  }

  async function handleUpdateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEventErrors({})
    setActionError(null)

    if (!editingEventId) {
      return
    }

    const errors: typeof eventErrors = {}
    if (!editEventForm.title.trim()) errors.title = "Az esemény megnevezése kötelező."
    if (!editEventForm.startDate) errors.startDate = "Az esemény kezdő napja kötelező."
    if (!editEventForm.oneDay && !editEventForm.endDate) {
      errors.endDate = "Többnapos eseménynél az utolsó nap is kötelező."
    }
    if (!editEventForm.oneDay && editEventForm.endDate && editEventForm.endDate < editEventForm.startDate) {
      errors.endDate = "Az utolsó nap nem lehet korábbi, mint a kezdő nap."
    }
    if (!editEventForm.location.trim()) errors.location = "A helyszín megadása kötelező."
    if (findProfanity(editEventForm.title)) errors.title = PROFANITY_ERROR
    if (findProfanity(editEventForm.location)) errors.location = PROFANITY_ERROR
    if (findProfanity(editEventForm.notes)) errors.submit = "A megjegyzésben nem megengedett szó van. Kérlek, fogalmazd át."
    if (Object.keys(errors).length > 0) {
      setEventErrors(errors)
      return
    }

    const previous = events.find((item) => item.id === editingEventId)
    const payload = {
      title: editEventForm.title.trim(),
      type: editEventForm.type,
      start_date: editEventForm.startDate,
      end_date: editEventForm.oneDay ? null : editEventForm.endDate || null,
      meeting_time: editEventForm.meetingTime || null,
      is_one_day: editEventForm.oneDay,
      location: placeName(editEventForm.location, previous?.location),
      notes: editEventForm.notes.trim(),
    }
    // Levél csak arról megy, ami a csapatnak számít: a megjegyzés javítása nem változás.
    const teamShouldKnow = Boolean(previous) && (
      previous?.title !== payload.title ||
      previous?.startDate !== payload.start_date ||
      (previous?.endDate || null) !== payload.end_date ||
      (previous?.meetingTime?.slice(0, 5) ?? null) !== payload.meeting_time ||
      previous?.location !== payload.location
    )

    if (eventSaveMode) return
    setEventSaveMode("edit")
    try {
      const { error } = await supabase
        .from("boat_events")
        .update(payload)
        .eq("id", editingEventId)
        .select()
        .single()

      if (error) {
        console.error("Esemény frissítési hiba:", error)
        setEventErrors({ submit: "Az esemény frissítése nem sikerült." })
        return
      }
      requestModeration("event", editingEventId)

      const nextDate = payload.is_one_day
        ? formatEventDate(payload.start_date)
        : `${formatEventDate(payload.start_date)} – ${formatEventDate(payload.end_date)}`

      if ((payload.end_date || payload.start_date) < getTodayKey()) {
        setPastEventsTotal((total) => total + 1)
      }
      if (previous) {
        setListings((prev) => followEvent(prev, previous, { title: payload.title, location: payload.location, startDate: payload.start_date, endDate: payload.end_date ?? "" }))
      }
      setEvents((prev) =>
        prev.map((item) =>
          item.id === editingEventId
            ? {
                ...item,
                title: payload.title,
                date: nextDate,
                location: payload.location,
                type: payload.type,
                details: payload.notes,
                meetingTime: payload.meeting_time,
                startDate: String(payload.start_date),
                endDate: payload.end_date ? String(payload.end_date) : "",
                oneDay: payload.is_one_day,
              }
            : item,
        ),
      )

      setIsEditEventModalOpen(false)
      setEditingEventId(null)
      setEditEventForm(EMPTY_EVENT_FORM)
      if (teamShouldKnow) announceToTeam("Az esemény frissítve.")
      else setActionNotice("Az esemény frissítve.")
    } catch (error) {
      console.error("Esemény frissítési hiba:", error)
      setEventErrors({ submit: "Az esemény frissítése nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra." })
    } finally {
      setEventSaveMode(null)
    }
  }

  async function deleteEvent(id: string) {
    if (deletingEventId) return
    setDeletingEventId(id)
    setActionError(null)
    setActionNotice(null)

    try {
      const { error } = await supabase.from("boat_events").delete().eq("id", id)

      if (error) {
        console.error("Esemény törlési hiba:", error)
        setActionError("Az esemény törlése nem sikerült.")
        return
      }

      const deletedEvent = events.find((event) => event.id === id)
      if (deletedEvent && (deletedEvent.endDate || deletedEvent.startDate) < getTodayKey()) {
        setPastEventsTotal((total) => Math.max(0, total - 1))
        setPastEventsFetched((count) => Math.max(0, count - 1))
      }
      setEvents((prev) => prev.filter((event) => event.id !== id))
      if (deletedEvent && (deletedEvent.endDate || deletedEvent.startDate) >= getTodayKey()) {
        setListings((prev) => followEvent(prev, deletedEvent, null))
      }
      setConfirmEventDeleteId(null)
      setIsEditEventModalOpen(false)
      setEditingEventId(null)
      setEditEventForm(EMPTY_EVENT_FORM)
      if (deletedEvent && (deletedEvent.endDate || deletedEvent.startDate) >= getTodayKey()) announceToTeam("Az esemény törölve.")
      else setActionNotice("Az esemény törölve.")
    } catch (error) {
      console.error("Esemény törlési hiba:", error)
      setActionError("Az esemény törlése nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra.")
    } finally {
      setDeletingEventId(null)
    }
  }

  return {
    expandedEventId,
    setExpandedEventId,
    isNewEventModalOpen,
    setIsNewEventModalOpen,
    isEditEventModalOpen,
    setIsEditEventModalOpen,
    eventSaveMode,
    setEventSaveMode,
    deletingEventId,
    setDeletingEventId,
    editingEventId,
    setEditingEventId,
    newEventForm,
    setNewEventForm,
    isRaceCalendarOpen,
    setIsRaceCalendarOpen,
    selectedCalendarRace,
    setSelectedCalendarRace,
    editEventForm,
    setEditEventForm,
    confirmEventDeleteId,
    setConfirmEventDeleteId,
    eventErrors,
    setEventErrors,
    openListingOf,
    applyRaceFromCalendar,
    resetNewEventForm,
    clearEventError,
    openEditEventModal,
    announceToTeam,
    handleCreateEvent,
    handleUpdateEvent,
    deleteEvent,
  }
}

export type EventActions = ReturnType<typeof useEventActions>
