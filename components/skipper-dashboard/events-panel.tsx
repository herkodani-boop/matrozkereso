"use client"

import Image from "next/image"
import { useAuth } from "@/components/auth-provider"
import { Plus, CalendarDays, Users, Trash2, PencilLine, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { NoteText } from "@/components/crew/crew-ui"
import { formatMeetingTime } from "@/lib/event-format"
import type { EventItem } from "@/components/skipper-dashboard/types"
import {
  getEventTypeBadgeClass,
  isMatchingListingToEvent,
  getTodayKey,
  getEventRelativeLabel,
  buildEventRoster,
} from "@/components/skipper-dashboard/format-utils"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import type { ListingView } from "@/components/skipper-dashboard/use-listing-view"
import type { Modals } from "@/components/skipper-dashboard/use-modals"
import type { EventActions } from "@/components/skipper-dashboard/use-event-actions"
import type { EventAttendance } from "@/components/skipper-dashboard/use-event-attendance"
import type { ProfileDialogState } from "@/components/skipper-dashboard/use-profile-dialog"

export function EventsPanel({
  data,
  feedback,
  view,
  modals,
  eventActions,
  attendance,
  profileDialog,
  user,
}: {
  data: DashboardData
  feedback: ActionFeedback
  view: ListingView
  modals: Modals
  eventActions: EventActions
  attendance: EventAttendance
  profileDialog: ProfileDialogState
  user: ReturnType<typeof useAuth>["user"]
}) {
  const {
    activeDashboardTab,
    setActiveDashboardTab,
    listings,
    teamMembers,
    events,
    eventsLoadError,
    showPastEvents,
    setShowPastEvents,
    pastEventsTotal,
    pastEventsFetched,
    setListingsRefreshKey,
  } = data
  const { setActionError } = feedback
  const { selectListingForApplicants } = view
  const { openListingModalFromEvent } = modals
  const {
    expandedEventId,
    setExpandedEventId,
    setIsNewEventModalOpen,
    resetNewEventForm,
    openEditEventModal,
  } = eventActions
  const {
    participantSaving,
    setEventApplicantToRemove,
    pastEventsLoading,
    setEventParticipantStatus,
    loadPastEvents,
  } = attendance
  const { setProfileTarget } = profileDialog

  return (
    <div
      id="dashboard-panel-events"
      role="tabpanel"
      aria-labelledby="dashboard-tab-events"
      hidden={activeDashboardTab !== "events"}
    >
    <section className="mb-10" aria-labelledby="events">
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-brand-line bg-brand-soft px-5 py-3">
          <h2 id="events" className="text-base font-semibold text-brand-ink">
            Események <span className="font-normal text-muted-foreground">· {events.filter((event) => (event.endDate || event.startDate) >= getTodayKey()).length}</span>
          </h2>
        <Button
          type="button"
          className="h-10 bg-brand! font-semibold text-white! hover:bg-brand/90!"
          onClick={() => {
            resetNewEventForm()
            setIsNewEventModalOpen(true)
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Új esemény
        </Button>
        </div>
        {eventsLoadError ? (
          <div role="alert" className="border-b border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>{eventsLoadError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setListingsRefreshKey((key) => key + 1)}
              >
                Újrapróbálás
              </Button>
            </div>
          </div>
        ) : null}
        {events.length === 0 && pastEventsTotal === 0 && !eventsLoadError ? (
          <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-line">
              <CalendarDays className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-foreground">Még nincsenek eseményeid</h3>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
                Hozz létre versenyeket, edzéseket vagy egyéb hajózási programokat, majd itt nyomon követheted a csapattagok részvételét.
              </p>
            </div>
            <Button
              type="button"
              className="h-10 bg-brand! font-semibold text-white! hover:bg-brand/90!"
              onClick={() => {
                resetNewEventForm()
                setIsNewEventModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Új esemény
            </Button>
          </div>
        ) : events.length > 0 || pastEventsTotal > 0 ? (
          <>
            {(() => {
              const todayKey = getTodayKey()
              const isPastEvent = (event: EventItem) => (event.endDate || event.startDate) < todayKey
              const upcomingEvents = events.filter((event) => !isPastEvent(event))
              const pastEvents = events.filter(isPastEvent)

              const renderEvent = (event: EventItem, past: boolean) => {
                const isExpanded = expandedEventId === event.id
                const roster = buildEventRoster(event, teamMembers, user?.id)
                const counts = { confirmed: 0, pending: 0, declined: 0, unset: 0 }
                roster.forEach((person) => {
                  counts[person.participant?.status ?? "unset"] += 1
                })
                const relativeLabel = getEventRelativeLabel(event, todayKey)
                const relatedListings = listings.filter((listing) => isMatchingListingToEvent(listing, event))
                const relatedListing = relatedListings.find((listing) => listing.isActive && !listing.isHistorical)
                  ?? relatedListings[0]
                const hasActiveListing = Boolean(relatedListing && relatedListing.isActive && !relatedListing.isHistorical)
                const applicantCount = relatedListing?.applicants.length ?? 0
                const hasNotes = Boolean(event.details)
                const meeting = formatMeetingTime(event.meetingTime)

                return (
                  <div
                    key={event.id}
                    className={`border-b border-border/70 border-l-4 last:border-b-0 ${past ? "opacity-70" : ""} ${
                      isExpanded ? "border-l-brand bg-brand-soft" : "border-l-transparent"
                    }`}
                  >
                    <div className={`flex items-center pr-3 transition-colors ${isExpanded ? "bg-card" : "hover:bg-secondary/40"}`}>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedEventId((prev) => (prev === event.id ? null : event.id))}
                      className="flex min-w-0 flex-1 items-center gap-3 py-4 pl-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ink"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-base font-semibold text-foreground ${isExpanded ? "min-w-0 break-words" : "truncate"}`}>{event.title}</span>
                          <Badge className={getEventTypeBadgeClass(event.type)}>{event.type}</Badge>
                          {hasActiveListing ? (
                            <Badge className="gap-1.5 border-0 bg-emerald-100 text-emerald-800 dark:bg-success-soft dark:text-success-ink" title="Aktív hirdetés fut az eseményre">
                              <span className="relative flex h-2 w-2" aria-hidden="true">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                              </span>
                              Hirdetés
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {event.date}{meeting ? <> · <span className="font-semibold text-foreground">találkozó {meeting}</span></> : null} · {event.location}
                          {relativeLabel ? <span className="ml-2 font-semibold text-[#2c7089] dark:text-brand-ink">{relativeLabel}</span> : null}
                        </p>
                      </div>
                      <span className="hidden shrink-0 items-center gap-1.5 text-sm font-medium text-foreground/70 sm:inline-flex">
                        <Users className="h-4 w-4" aria-hidden="true" />
                        {roster.length > 0 ? `${counts.confirmed} / ${roster.length}` : counts.confirmed} részt vesz
                      </span>
                      <ChevronDown
                        className={`h-6 w-6 shrink-0 text-foreground/70 transition-transform ${isExpanded ? "rotate-180 text-brand-ink" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                      {!past ? (
                      <button
                        type="button"
                        title="Esemény szerkesztése"
                        aria-label={`Esemény szerkesztése: ${event.title}`}
                        onClick={() => openEditEventModal(event)}
                        className="ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-ink text-foreground/80 transition-colors hover:bg-brand-soft hover:text-brand-ink"
                      >
                        <PencilLine className="h-4 w-4" aria-hidden="true" />
                      </button>
                      ) : null}
                    </div>

                    {isExpanded ? (
                      <div className="border-t border-brand-line px-5 pb-5 pt-5">
                        {hasNotes ? (
                          <div className="mb-6 max-w-2xl">
                            <p className="mb-1 text-sm font-semibold text-foreground">Megjegyzés</p>
                            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-foreground/80">
                              <NoteText text={event.details} />
                            </p>
                          </div>
                        ) : null}

                        <p className="mb-1 text-sm font-semibold text-foreground">
                          Résztvevők <span className="font-normal text-muted-foreground">· {roster.length}</span>
                        </p>
                        {roster.length === 0 ? (
                          <p className="py-3 text-sm text-muted-foreground">Még nincs csapattag a hajón.</p>
                        ) : (
                          <div className="max-w-3xl divide-y divide-border/70">
                            {roster.map((person) => {
                              const status = person.participant?.status ?? null
                              const mutationKey = `${event.id}:${person.id}`
                              const isSavingParticipant = participantSaving[mutationKey] ?? false
                              const isCaptainParticipant = person.id === user?.id
                              const isListingOrigin = !isCaptainParticipant && person.source === "listing"
                              const options = [
                                { value: "confirmed", label: "Részt vesz", active: "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-700 dark:bg-emerald-700", hover: "hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-success-soft dark:hover:text-success-ink" },
                                { value: "unset", label: "Nem döntött", active: "border-slate-500 bg-slate-500 text-white", hover: "hover:border-slate-400 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-secondary dark:hover:text-foreground" },
                                { value: "declined", label: "Nem vesz részt", active: "border-rose-600 bg-rose-600 text-white", hover: "hover:border-rose-400 hover:bg-rose-50 hover:text-rose-800 dark:hover:bg-rose-400/15 dark:hover:text-rose-200" },
                              ] as const

                              return (
                                <div
                                  key={`${event.id}-${person.id}`}
                                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    <span className="relative flex h-9 w-9 shrink-0 overflow-hidden rounded-full bg-secondary">
                                      <Image
                                        src={person.avatar || "/placeholder.svg"}
                                        alt={person.name}
                                        fill
                                        className="object-cover"
                                        sizes="36px"
                                      />
                                    </span>
                                    <div className="min-w-0">
                                      <button
                                        type="button"
                                        title="Felhasználó részletei"
                                        onClick={() => {
                                          setActionError(null)
                                          setProfileTarget({ userId: person.id, name: person.name, avatar: person.avatar })
                                        }}
                                        className="block max-w-full truncate rounded text-left text-sm font-medium text-foreground underline-offset-2 outline-none hover:text-brand-ink hover:underline focus-visible:ring-2 focus-visible:ring-brand-ink"
                                      >
                                        {person.name}
                                      </button>
                                      <p className="text-xs text-muted-foreground">
                                        {isCaptainParticipant ? "Kapitány" : isListingOrigin ? "Jelentkező" : "Csapattag"}
                                      </p>
                                    </div>
                                    {isListingOrigin ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        title="Jelentkező eltávolítása az eseményről"
                                        aria-label={`Jelentkező eltávolítása az eseményről: ${person.name}`}
                                        disabled={past || isSavingParticipant}
                                        onClick={() => setEventApplicantToRemove({
                                          eventId: event.id,
                                          userId: person.id,
                                          name: person.name,
                                        })}
                                        className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                      >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                      </Button>
                                    ) : null}
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <div
                                      role="group"
                                      aria-label={`Részvételi státusz: ${person.name}`}
                                      className="inline-flex flex-1 gap-1.5 sm:flex-none"
                                    >
                                      {options.map((option) => {
                                        const isActive = option.value === "unset" ? !status || status === "unset" || status === "pending" : status === option.value
                                        return (
                                          <button
                                            key={option.value}
                                            type="button"
                                            aria-pressed={isActive}
                                            disabled={past || isSavingParticipant || !person.id}
                                            onClick={() => {
                                              if (isActive) return
                                              void setEventParticipantStatus(event.id, person.id, option.value)
                                            }}
                                            className={`inline-flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-lg border px-1 text-sm font-medium transition-colors disabled:opacity-60 sm:flex-none sm:px-3 ${past ? "cursor-not-allowed" : ""} ${
                                              isActive
                                                ? option.active
                                                : `border-border bg-card text-foreground/80 ${option.hover}`
                                            }`}
                                          >
                                            {option.label}
                                          </button>
                                        )
                                      })}
                                    </div>
                                    <span role="status" className="sr-only text-xs text-muted-foreground sm:not-sr-only sm:w-12 sm:shrink-0">
                                      {isSavingParticipant ? "Mentés..." : ""}
                                    </span>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}

                        <div className="mt-4 flex max-w-3xl flex-wrap items-center gap-3 border-t border-border/70 pt-4">
                          {hasActiveListing && relatedListing ? (
                            <>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 border-brand/40 font-semibold text-brand-ink hover:bg-brand-soft hover:text-brand-ink"
                              onClick={() => {
                                selectListingForApplicants(relatedListing.id)
                                setActiveDashboardTab("listings")
                              }}
                            >
                              Jelentkezők megtekintése ({applicantCount})
                            </Button>
                            <span className="text-sm text-muted-foreground">Aktív hirdetés fut.</span>
                            </>                              ) : !past ? (
                            <>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 border-brand/40 font-semibold text-brand-ink hover:bg-brand-soft hover:text-brand-ink"
                              onClick={() => openListingModalFromEvent(event)}
                            >
                              Hirdetés feladása
                            </Button>
                            <span className="text-sm text-muted-foreground">Keress csapattagot erre az eseményre.</span>
                            </>
                          ) : null}

                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              }

              return (
                <>
                  {upcomingEvents.length > 0 ? (
                    upcomingEvents.map((event) => renderEvent(event, false))
                  ) : (
                    <p className="px-5 py-6 text-center text-sm text-muted-foreground">Nincs közelgő esemény.</p>
                  )}
                  {pastEventsTotal > 0 || pastEvents.length > 0 ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={showPastEvents}
                        onClick={() => {
                          const next = !showPastEvents
                          setShowPastEvents(next)
                          if (next && pastEventsFetched === 0 && pastEventsTotal > 0) void loadPastEvents()
                        }}
                        className="flex w-full items-center justify-between border-t border-border bg-secondary/30 px-5 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary/50"
                      >
                        <span>Korábbi események ({Math.max(pastEventsTotal, pastEvents.length)})</span>
                        <ChevronDown className={`h-4 w-4 transition-transform ${showPastEvents ? "rotate-180" : ""}`} aria-hidden="true" />
                      </button>
                      {showPastEvents ? (
                        <>
                          {[...pastEvents]
                            .sort((first, second) => second.startDate.localeCompare(first.startDate))
                            .map((event) => renderEvent(event, true))}
                          {pastEventsLoading && pastEvents.length === 0 ? (
                            <div aria-busy="true" className="flex flex-col gap-4 px-5 py-4">
                              <span className="sr-only">Betöltés…</span>
                              {[0, 1].map((index) => (
                                <div key={index} className="flex flex-col gap-2">
                                  <Skeleton className="h-4 w-2/5" />
                                  <Skeleton className="h-3.5 w-3/5" />
                                </div>
                              ))}
                            </div>
                          ) : null}
                          {pastEvents.length < pastEventsTotal ? (
                            <div className="border-t border-border/70 px-5 py-3 text-center">
                              <Button
                                type="button"
                                variant="outline"
                                className="h-9 border-brand/40 font-medium text-brand-ink hover:bg-brand-soft hover:text-brand-ink"
                                disabled={pastEventsLoading}
                                onClick={() => void loadPastEvents()}
                              >
                                {pastEventsLoading
                                  ? "Betöltés…"
                                  : `Továbbiak betöltése (${pastEventsTotal - pastEvents.length} hátra)`}
                              </Button>
                            </div>
                          ) : null}
                        </>
                      ) : null}
                    </>
                  ) : null}                    </>
              )
            })()}
          </>
        ) : null}
      </div>
    </section>
    </div>
  )
}
