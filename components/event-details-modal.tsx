"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { LoaderCircle, UserX } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { EventFacts } from "@/components/event-facts"
import { Skeleton } from "@/components/ui/skeleton"
import { NoteText } from "@/components/crew/crew-ui"
import { eventNote } from "@/lib/event-format"
import { supabase } from "@/lib/supabase"
import { BoatPlaceholder } from "@/components/boat-placeholder"

export type EventDetailsSummary = {
  id: string
  title: string
  startDate: string
  endDate: string | null
  meetingTime: string | null
  location: string
  boatName: string
}

type Participant = {
  userId: string
  name: string
  avatar: string | null
  status: "confirmed" | "declined" | "open"
}

const GROUPS: { status: Participant["status"]; title: string }[] = [
  { status: "confirmed", title: "Megy" },
  { status: "declined", title: "Nem megy" },
  { status: "open", title: "Még nem válaszolt" },
]

// Egy más hajó eseményének részletei a legénység kezdőlapján. A Csapataim oldal ablaka (TeamEventDialog) a teljes
// csapatot ismeri; itt csak azok látszanak, akik már szerepelnek az eseményen.
export function EventDetailsModal({ event, open, onOpenChange, ...details }: { event: EventDetailsSummary | null; open: boolean; onOpenChange: (open: boolean) => void } & DetailsProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg">
        {/* Eseményenként külön példány: másik esemény megnyitásakor tiszta állapottal, újra tölt. */}
        {event ? <EventDetails key={event.id} event={event} {...details} /> : null}
      </DialogContent>
    </Dialog>
  )
}

type DetailsProps = {
  currentUserId?: string | null
  onCancelParticipation?: () => void
  canceling?: boolean
  actionError?: string | null
}

function EventDetails({ event, currentUserId = null, onCancelParticipation, canceling = false, actionError = null }: { event: EventDetailsSummary } & DetailsProps) {
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [boatImage, setBoatImage] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [participants, setParticipants] = useState<Participant[]>([])
  const eventId = event.id

  useEffect(() => {
    let active = true

    const loadDetails = async () => {
      const [eventResult, attendeesResult] = await Promise.all([
        supabase.from("boat_events").select("notes, boat:boats(image_url)").eq("id", eventId).maybeSingle(),
        supabase.from("boat_event_attendees").select("user_id, status").eq("event_id", eventId),
      ])

      if (!active) return

      if (eventResult.error || attendeesResult.error) {
        console.error("Esemény részletei lekérdezési hiba:", eventResult.error ?? attendeesResult.error)
        setLoadError(true)
        setLoading(false)
        return
      }

      const boat = Array.isArray(eventResult.data?.boat) ? eventResult.data.boat[0] : eventResult.data?.boat
      setBoatImage(boat?.image_url ?? null)
      setNote(eventNote(eventResult.data?.notes))

      const attendeeRows = attendeesResult.data ?? []
      const userIds = Array.from(new Set(attendeeRows.map((row) => String(row.user_id))))
      const profiles = new Map<string, { full_name?: string; avatar_url?: string | null }>()

      if (userIds.length > 0) {
        const { data, error } = await supabase.from("visible_event_participant_profiles").select("id, full_name, avatar_url").in("id", userIds)
        if (error) console.error("Résztvevő profilok lekérdezési hiba:", error)
        for (const profile of data ?? []) profiles.set(String(profile.id), profile)
      }

      if (!active) return

      setParticipants(
        attendeeRows
          .map((row): Participant => {
            const profile = profiles.get(String(row.user_id))
            return {
              userId: String(row.user_id),
              name: profile?.full_name || "Résztvevő",
              avatar: profile?.avatar_url || null,
              status: row.status === "confirmed" || row.status === "declined" ? row.status : "open",
            }
          })
          .sort((first, second) => first.name.localeCompare(second.name, "hu")),
      )
      setLoading(false)
    }

    void loadDetails()

    return () => {
      active = false
    }
  }, [eventId])

  const going = participants.some((person) => person.userId === currentUserId && person.status === "confirmed")

  return (
    <>
      <div className="relative h-32 w-full shrink-0 bg-brand-soft">
        {boatImage ? <Image src={boatImage} alt="" fill className="object-cover" sizes="(max-width: 640px) 100vw, 512px" /> : <BoatPlaceholder />}
      </div>

      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <DialogHeader className="gap-1">
          <p className="text-sm font-semibold text-brand-ink">{event.boatName}</p>
          <DialogTitle className="text-balance text-2xl font-bold leading-tight tracking-tight">{event.title}</DialogTitle>
          <DialogDescription className="sr-only">Az esemény részletei és a résztvevők</DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl border border-border px-4 py-1">
          <EventFacts startDate={event.startDate} endDate={event.endDate} meetingTime={event.meetingTime} location={event.location} />
        </div>

        {loadError ? (
          <p role="alert" className="text-sm text-destructive">Az esemény részleteit nem sikerült betölteni. Próbáld újra később.</p>
        ) : loading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : (
          <>
            {note ? (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-muted-foreground">A kapitány megjegyzése</h3>
                <p className="whitespace-pre-line rounded-xl bg-secondary px-4 py-3 text-[15px] leading-relaxed"><NoteText text={note} /></p>
              </div>
            ) : null}

            {GROUPS.map((group) => {
              const people = participants.filter((person) => person.status === group.status)
              return people.length > 0 ? (
                <div key={group.status} className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold">{group.title} ({people.length})</h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {people.map((person) => (
                      <li key={person.userId} className={`inline-flex items-center gap-2 rounded-full bg-secondary py-1 pl-1 pr-3 text-sm ${group.status === "confirmed" ? "font-medium" : "text-muted-foreground"}`}>
                        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-[11px] font-bold text-brand-ink" aria-hidden="true">
                          {person.avatar ? <Image src={person.avatar} alt="" fill sizes="28px" className="object-cover" /> : person.name.charAt(0).toUpperCase()}
                        </span>
                        {person.userId === currentUserId ? "Te" : person.name}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null
            })}

            {actionError ? <p role="alert" className="text-sm text-destructive">{actionError}</p> : null}

            {onCancelParticipation && going ? (
              <Button type="button" variant="outline" disabled={canceling} onClick={onCancelParticipation} className="h-11 self-start">
                {canceling ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserX className="h-4 w-4" aria-hidden="true" />}
                {canceling ? "Mentés..." : "Mégsem tudok menni"}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </>
  )
}
