"use client"

import { useRef, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import { getTodayKey } from "@/components/skipper-dashboard/format-utils"
import { saveEventAttendeeStatus, buildEventItems } from "@/components/skipper-dashboard/event-data"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"

const PAST_EVENTS_PAGE_SIZE = 10

export function useEventAttendance(data: DashboardData, feedback: ActionFeedback, user: ReturnType<typeof useAuth>["user"]) {
  const { teamMembers, events, setEvents, setEventsLoadError, pastEventsFetched, setPastEventsFetched, boat } = data
  const { setActionNotice, setActionError } = feedback

  const [participantSaving, setParticipantSaving] = useState<Record<string, boolean>>({})
  const [eventApplicantToRemove, setEventApplicantToRemove] = useState<{
    eventId: string
    userId: string
    name: string
  } | null>(null)
  const [pastEventsLoading, setPastEventsLoading] = useState(false)
  const participantMutationRef = useRef(new Set<string>())

  async function setEventParticipantStatus(
    eventId: string,
    userId: string,
    nextStatus: "confirmed" | "pending" | "declined" | "unset" | null,
  ): Promise<boolean> {
    if (!userId) return false

    const event = events.find((item) => item.id === eventId)
    const currentParticipant = event?.participants.find((participant) => participant.userId === userId)
    const mutationKey = `${eventId}:${userId}`

    if (!event || participantMutationRef.current.has(mutationKey)) return false
    if ((nextStatus === null && !currentParticipant) || currentParticipant?.status === nextStatus) return false

    participantMutationRef.current.add(mutationKey)
    setParticipantSaving((prev) => ({ ...prev, [mutationKey]: true }))
    setActionError(null)
    setActionNotice(null)

    try {
      const result = nextStatus === null
        ? await supabase
            .from("boat_event_attendees")
            .delete()
            .eq("event_id", eventId)
            .eq("user_id", userId)
            .select("id")
            .maybeSingle()
        : currentParticipant
        ? await supabase
            .from("boat_event_attendees")
            .update({ status: nextStatus })
            .eq("event_id", eventId)
            .eq("user_id", userId)
            .select("id")
            .maybeSingle()
        : await saveEventAttendeeStatus(eventId, userId, nextStatus)

      if (result.error || !result.data) {
        console.error("Esemény résztvevő státusz mentési hiba:", result.error)
        setActionError(result.error
          ? nextStatus === null
            ? "A jelentkező eltávolítása nem sikerült. Próbáld újra."
            : "A résztvevő státuszának mentése nem sikerült. Próbáld újra."
          : "A résztvevő állapota időközben megváltozott. Töltsd újra az eseményt.")
        return false
      }

      const matchingMember = teamMembers.find((member) => member.userId === userId)
      setEvents((prev) =>
        prev.map((item) => {
          if (item.id !== eventId) return item

          return {
            ...item,
            participants: nextStatus === null
              ? item.participants.filter((participant) => participant.userId !== userId)
              : currentParticipant
                ? item.participants.map((participant) =>
                    participant.userId === userId ? { ...participant, status: nextStatus } : participant,
                  )
                : [
                  ...item.participants,
                  {
                    userId,
                    name: matchingMember?.name || "Résztvevő",
                    avatar: matchingMember?.avatar || "/placeholder.svg",
                    status: nextStatus,
                    source: matchingMember ? "team" : "listing",
                  },
                ],
          }
        }),
      )
      setActionNotice(nextStatus === null ? "A jelentkező eltávolítva az eseményről." : "A részvételi státusz frissítve.")
      return true
    } catch (error) {
      console.error("Esemény résztvevő státusz mentési hiba:", error)
      setActionError(nextStatus === null
        ? "A jelentkező eltávolítása nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra."
        : "A résztvevő státuszának mentése nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra.")
      return false
    } finally {
      participantMutationRef.current.delete(mutationKey)
      setParticipantSaving((prev) => ({ ...prev, [mutationKey]: false }))
    }
  }

  async function loadPastEvents() {
    if (!boat?.id || !user || pastEventsLoading) return
    setPastEventsLoading(true)
    try {
      const todayKey = getTodayKey()
      const { data, error } = await supabase
        .from("boat_events")
        .select("*")
        .eq("boat_id", boat.id)
        .or(`end_date.lt.${todayKey},and(end_date.is.null,start_date.lt.${todayKey})`)
        .order("start_date", { ascending: false })
        .range(pastEventsFetched, pastEventsFetched + PAST_EVENTS_PAGE_SIZE - 1)

      if (error) throw error

      const rows = data ?? []
      const { items, participantsFailed } = await buildEventItems(rows, user.id)
      setPastEventsFetched((count) => count + rows.length)
      setEvents((previous) => {
        const knownIds = new Set(previous.map((item) => item.id))
        return [...previous, ...items.filter((item) => !knownIds.has(item.id))]
      })
      if (participantsFailed) {
        setEventsLoadError("A korábbi események betöltődtek, de a résztvevőket nem sikerült lekérni.")
      }
    } catch (error) {
      console.error("Korábbi események lekérdezési hiba:", error)
      setEventsLoadError("A korábbi eseményeket nem sikerült betölteni. Próbáld újra.")
    } finally {
      setPastEventsLoading(false)
    }
  }

  return {
    participantSaving,
    setParticipantSaving,
    eventApplicantToRemove,
    setEventApplicantToRemove,
    pastEventsLoading,
    setPastEventsLoading,
    participantMutationRef,
    setEventParticipantStatus,
    loadPastEvents,
  }
}

export type EventAttendance = ReturnType<typeof useEventAttendance>
