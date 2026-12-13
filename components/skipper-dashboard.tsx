"use client"

import Image from "next/image"
import { useAuth } from "@/components/auth-provider"
import {
  Anchor,
  Plus,
  ShipWheel,
  MapPin,
  CalendarDays,
  Users,
  Check,
  X,
  Share2,
  Phone,
  Mail,
  UserPlus,
  Trash2,
  Archive,
  PencilLine,
  RotateCcw,
  ChevronDown,
  Trophy,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthGateModal } from "@/components/auth-gate-modal"
import { NoteText } from "@/components/crew/crew-ui"
import { SiteFooter } from "@/components/site-footer"
import { formatMeetingTime, nextDigestLabel } from "@/lib/event-format"
import { PRIMARY_BOAT, type EventItem, type TeamMember } from "@/components/skipper-dashboard/types"
import {
  getEventTypeBadgeClass,
  calculateAge,
  experienceLevelLabel,
  isMatchingListingToEvent,
  resolveAvatarUrl,
  resolveCrewTypeLabel,
  getTodayKey,
  isSoon,
  getEventRelativeLabel,
  buildEventRoster,
} from "@/components/skipper-dashboard/format-utils"
import { splitApplicationMessage } from "@/lib/listing"
import { ShareListingDialog } from "@/components/listing/share"
import { ListingEditDialog } from "@/components/skipper-dashboard/listing-edit-dialog"
import { applicantsToldText, listingWanted, listingWhenAndWhere, toListing } from "@/components/skipper-dashboard/listings"
import { BoatRegistrationModal } from "@/components/skipper-dashboard/boat-registration-modal"
import { RaceCalendarPicker } from "@/components/skipper-dashboard/race-calendar-picker"
import { EventTypeSelector } from "@/components/skipper-dashboard/event-type-selector"
import { InviteDialog, nameFromEmail } from "@/components/skipper-dashboard/invite-dialog"
import { JoinRequests } from "@/components/skipper-dashboard/join-requests"
import { EMPTY_EVENT_FORM, useEventActions } from "@/components/skipper-dashboard/use-event-actions"
import { useDashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import { useActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import { useListingView, APPLICANT_PAGE_SIZE } from "@/components/skipper-dashboard/use-listing-view"
import { useModals } from "@/components/skipper-dashboard/use-modals"
import { useEventAttendance } from "@/components/skipper-dashboard/use-event-attendance"
import { useTeamActions } from "@/components/skipper-dashboard/use-team-actions"
import { useListingActions } from "@/components/skipper-dashboard/use-listing-actions"
import { useDeepLinks } from "@/components/skipper-dashboard/use-deep-links"
import { useJoinRequests } from "@/components/skipper-dashboard/use-join-requests"
import { useProfileDialog } from "@/components/skipper-dashboard/use-profile-dialog"

export function SkipperDashboard() {
  const { user } = useAuth()
  const data = useDashboardData(user)
  const feedback = useActionFeedback()
  const view = useListingView(data)
  const modals = useModals()
  const eventActions = useEventActions(data, feedback, user)
  const attendance = useEventAttendance(data, feedback, user)
  const team = useTeamActions(data, feedback, view.selected)
  const listingActions = useListingActions(data, view, feedback)
  const {
    activeDashboardTab,
    setActiveDashboardTab,
    listings,
    setListings,
    setSelectedId,
    loadingListings,
    listingsLoadError,
    pendingCountsError,
    teamMembers,
    setTeamMembers,
    formerMembers,
    setFormerMembers,
    teamLoading,
    teamError,
    setTeamError,
    teamLoadError,
    events,
    eventsLoadError,
    showPastEvents,
    setShowPastEvents,
    pastEventsTotal,
    pastEventsFetched,
    profile,
    boat,
    setBoat,
    hasBoat,
    setHasBoat,
    boatLoading,
    boatLoadError,
    applicantsLoading,
    applicantsLoadError,
    statuses,
    setListingsRefreshKey,
    initialTabResolvedRef,
    activeCrewCount,
  } = data
  const {
    actionNotice,
    setActionNotice,
    actionError,
    setActionError,
  } = feedback
  const {
    showPreviousListings,
    setShowPreviousListings,
    setApplicantFilter,
    setApplicantLimit,
    applicantSearch,
    setApplicantSearch,
    setPinnedApplicantIds,
    selectListingForApplicants,
    toggleListing,
    selected,
    applicantCounts,
    activeApplicantFilter,
    normalizedApplicantSearch,
    filteredApplicants,
    visibleApplicants,
    previousListingsCount,
    displayedListings,
    livePendingCount,
    totalPendingCount,
  } = view
  const {
    modalOpen,
    setModalOpen,
    modalView,
    listingPrefill,
    nonce,
    isBoatModalOpen,
    setIsBoatModalOpen,
    boatModalMode,
    setBoatModalMode,
    openModal,
    openListingModalFromEvent,
  } = modals
  const {
    expandedEventId,
    setExpandedEventId,
    isNewEventModalOpen,
    setIsNewEventModalOpen,
    isEditEventModalOpen,
    setIsEditEventModalOpen,
    eventSaveMode,
    deletingEventId,
    editingEventId,
    setEditingEventId,
    newEventForm,
    setNewEventForm,
    isRaceCalendarOpen,
    setIsRaceCalendarOpen,
    selectedCalendarRace,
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
    handleCreateEvent,
    handleUpdateEvent,
    deleteEvent,
  } = eventActions
  const {
    participantSaving,
    eventApplicantToRemove,
    setEventApplicantToRemove,
    pastEventsLoading,
    setEventParticipantStatus,
    loadPastEvents,
  } = attendance
  const {
    isInviteModalOpen,
    setIsInviteModalOpen,
    showFormerMembers,
    setShowFormerMembers,
    reactivatingMemberId,
    confirmRemoveMemberId,
    setConfirmRemoveMemberId,
    removingTeamMemberId,
    addingTeamMemberApplicantId,
    resendingEmail,
    visibleFormerMembers,
    resendInvitation,
    showInvitedMember,
    reactivateFormerMember,
    handleRemoveTeamMember,
    confirmRemoveTeamMember,
    findTeamMember,
    inviteApplicantToTeam,
  } = team
  const {
    statusSaving,
    listingMutatingId,
    deletingId,
    confirmDeleteId,
    setConfirmDeleteId,
    confirmArchiveId,
    setConfirmArchiveId,
    archivingId,
    contactSharingId,
    editingListingId,
    setEditingListingId,
    sharingListing,
    setSharingListing,
    confirmRevokeApplicantId,
    setConfirmRevokeApplicantId,
    shareContactOnAccept,
    applicantMutationRef,
    updateShareContactOnAccept,
    deleteListing,
    shareListing,
    archiveListing,
    decide,
    shareCaptainContact,
    addAcceptedApplicantToEvent,
  } = listingActions
  useDeepLinks({
    setActiveDashboardTab,
    listings,
    setSelectedId,
    setTeamError,
    events,
    hasBoat,
    boatLoading,
    initialTabResolvedRef,
    openModal,
    openListingModalFromEvent,
    setExpandedEventId,
    setIsNewEventModalOpen,
    resetNewEventForm,
    setIsInviteModalOpen,
    setApplicantFilter,
  })
  const { joinRequests, setJoinRequests } = useJoinRequests(boat?.id ?? null)
  const { photoPreview, setPhotoPreview, profileTarget, setProfileTarget, profileDetails } = useProfileDialog(listings)

  return (
    <div className="flex min-h-screen flex-col bg-secondary/40">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {boatLoading ? (
          <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
            Hajóadatok betöltése...
          </div>
        ) : boatLoadError ? (
          <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 text-center">
            <p role="alert" className="text-sm text-destructive">{boatLoadError}</p>
            <Button type="button" variant="outline" onClick={() => setListingsRefreshKey((key) => key + 1)}>
              Újrapróbálás
            </Button>
          </div>
        ) : hasBoat ? (
          <>
            <div className="mb-5">
              <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Kapitányi Vezérlőpult
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Kezeld a hajóidat, hirdetéseidet és a beérkező jelentkezőket egy helyen.
              </p>
            </div>

        {/* SECTION A: Boat management */}
        <section className="mb-6" aria-label="Hajó kezelése">
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="relative aspect-[3/1] min-h-44 w-full overflow-hidden bg-brand-soft">
             <Image
                src={(boat?.image_url ?? PRIMARY_BOAT.image) || "/placeholder.svg"}
                alt={`${(boat?.name ?? PRIMARY_BOAT.name)} vitorlás`}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 896px"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 to-transparent" aria-hidden="true" />
              <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-3 p-5">
                <h3 className="text-2xl font-bold text-white drop-shadow">{boat?.name ?? PRIMARY_BOAT.name}</h3>
                <Badge className="border-0 bg-white/90 text-brand hover:bg-white/90">Elsődleges hajó</Badge>
              </div>
              <button
                type="button"
                aria-label="Hajó adatainak szerkesztése"
                title="Hajó adatainak szerkesztése"
                onClick={() => {
                  setBoatModalMode("edit")
                  setIsBoatModalOpen(true)
                }}
                className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-brand shadow-sm transition-colors hover:bg-white"
              >
                <PencilLine className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 px-5 py-4 text-sm text-foreground">
              <span className="flex items-center gap-1.5">
                <ShipWheel className="h-4 w-4 text-brand-ink" aria-hidden="true" />
                {boat?.type ?? PRIMARY_BOAT.type}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-brand-ink" aria-hidden="true" />
                {boat?.harbor ?? PRIMARY_BOAT.harbor}
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-brand-ink" aria-hidden="true" />
                Max {boat?.max_crew_size ?? "—"} fő
              </span>
              <span className="flex items-center gap-1.5 text-muted-foreground">
                Csapat: {resolveCrewTypeLabel(boat?.team_type)}
              </span>
            </div>
          </div>
        </section>

        <div
          role="tablist"
          aria-label="Kapitányi dashboard"
          onKeyDown={(event) => {
            const tabs = ["team", "events", "listings"] as const
            const currentIndex = tabs.indexOf(activeDashboardTab)
            const nextIndex = event.key === "ArrowRight"
              ? (currentIndex + 1) % tabs.length
              : event.key === "ArrowLeft"
                ? (currentIndex - 1 + tabs.length) % tabs.length
                : event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? tabs.length - 1
                    : -1

            if (nextIndex < 0) return

            event.preventDefault()
            const nextTab = tabs[nextIndex]
            setActiveDashboardTab(nextTab)
            document.getElementById(`dashboard-tab-${nextTab}`)?.focus()
          }}
          className="mb-6 grid grid-cols-3 gap-1 rounded-xl border border-border bg-secondary/70 p-1"
        >
          <button
            id="dashboard-tab-team"
            type="button"
            role="tab"
            aria-selected={activeDashboardTab === "team"}
            aria-controls="dashboard-panel-team"
            tabIndex={activeDashboardTab === "team" ? 0 : -1}
            onClick={() => setActiveDashboardTab("team")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${activeDashboardTab === "team" ? "bg-card font-semibold text-brand-ink shadow-[0_1px_3px_rgba(14,63,87,0.15),inset_0_-4px_0_0_var(--color-brand)]" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
          >
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Csapat</span>
            {joinRequests.length > 0 ? (
              <span
                className="rounded-full bg-brand-orange px-1.5 text-[11px] font-semibold leading-5 text-brand-orange-foreground"
                aria-label={`${joinRequests.length} csatlakozási kérés`}
              >
                {joinRequests.length > 9 ? "9+" : joinRequests.length}
              </span>
            ) : null}
          </button>
          <button
            id="dashboard-tab-events"
            type="button"
            role="tab"
            aria-selected={activeDashboardTab === "events"}
            aria-controls="dashboard-panel-events"
            tabIndex={activeDashboardTab === "events" ? 0 : -1}
            onClick={() => setActiveDashboardTab("events")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${activeDashboardTab === "events" ? "bg-card font-semibold text-brand-ink shadow-[0_1px_3px_rgba(14,63,87,0.15),inset_0_-4px_0_0_var(--color-brand)]" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
          >
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Események</span>
          </button>
          <button
            id="dashboard-tab-listings"
            type="button"
            role="tab"
            aria-selected={activeDashboardTab === "listings"}
            aria-controls="dashboard-panel-listings"
            tabIndex={activeDashboardTab === "listings" ? 0 : -1}
            onClick={() => setActiveDashboardTab("listings")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:flex-row sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${activeDashboardTab === "listings" ? "bg-card font-semibold text-brand-ink shadow-[0_1px_3px_rgba(14,63,87,0.15),inset_0_-4px_0_0_var(--color-brand)]" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}
          >
            <Anchor className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Hirdetések</span>
            {totalPendingCount > 0 ? (
              <span
                className="rounded-full bg-brand-orange px-1.5 text-[11px] font-semibold leading-5 text-brand-orange-foreground"
                aria-label={`${totalPendingCount} új jelentkező`}
              >
                {totalPendingCount > 9 ? "9+" : totalPendingCount}
              </span>
            ) : null}
          </button>
        </div>

        <div
          id="dashboard-panel-team"
          role="tabpanel"
          aria-labelledby="dashboard-tab-team"
          hidden={activeDashboardTab !== "team"}
        >
        <section className="mb-10" aria-labelledby="team-section">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-brand-line bg-brand-soft px-5 py-3">
              <h2 id="team-section" className="text-base font-semibold text-brand-ink">
                Csapat <span className="font-normal text-muted-foreground">· {activeCrewCount + 1} fő</span>
              </h2>
              <Button
                type="button"
                className="h-10 bg-brand! font-semibold text-white! hover:bg-brand/90!"
                onClick={() => {
                  setTeamError(null)
                  setIsInviteModalOpen(true)
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Meghívás
              </Button>
            </div>

            {teamError ? (
              <div role="alert" className="border-b border-destructive/20 bg-destructive/5 px-5 py-3 text-sm text-destructive">
                {teamError}
              </div>
            ) : null}

            {boat?.id ? (
              <JoinRequests
                boatId={boat.id}
                requests={joinRequests}
                onDecided={(decidedIds, members) => {
                  const joinedIds = new Set(members.map((member) => member.userId))
                  const joinedEmails = new Set(members.map((member) => member.email.toLowerCase()))
                  setJoinRequests((prev) => prev.filter((request) => !decidedIds.includes(request.id)))
                  setFormerMembers((prev) => prev.filter((member) => !joinedIds.has(member.userId)))
                  setTeamMembers((prev) => [
                    ...members.map((member): TeamMember => ({
                      id: member.id,
                      userId: member.userId,
                      name: member.name,
                      email: member.email,
                      role: "Csapattag",
                      avatar: member.avatarUrl || "/placeholder.svg",
                      phone: member.phone,
                      status: "active",
                    })),
                    ...prev.filter((member) => !joinedIds.has(member.userId) && !joinedEmails.has(member.email.toLowerCase())),
                  ])
                  if (members.length > 0) {
                    setActionNotice(members.length === 1 ? `${members[0].name} mostantól csapattag. Levélben is megírtuk neki.` : `${members.length} új csapattagod van. Levélben is megírtuk nekik.`)
                  }
                }}
              />
            ) : null}

            {teamLoading ? (
              <div role="status" className="px-5 py-6 text-sm text-muted-foreground">
                Csapattagok betöltése...
              </div>
            ) : teamLoadError ? (
              <div role="alert" className="px-5 py-6 text-sm text-destructive">
                <p>{teamLoadError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setListingsRefreshKey((key) => key + 1)}
                >
                  Újrapróbálás
                </Button>
              </div>
            ) : (
              <>
                {[
                  {
                    key: "active",
                    label: null,
                    members: [
                      {
                        id: "captain",
                        userId: user?.id ?? "",
                        name: profile?.full_name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Kapitány",
                        email: user?.email ?? "",
                        role: "Kapitány",
                        avatar: profile?.avatar_url || "/placeholder.svg",
                        phone: null,
                        status: "active",
                      } as TeamMember,
                      ...teamMembers.filter((member) => member.status === "active"),
                    ],
                  },
                  { key: "invited", label: "Meghívva", members: teamMembers.filter((member) => member.status !== "active") },
                ].map((group) =>
                  group.members.length === 0 ? null : (
                    <div key={group.key}>
                      {group.label ? (
                        <p className="border-t border-border bg-secondary/30 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {group.label} · {group.members.length}
                        </p>
                      ) : null}
                      {group.members.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center gap-4 border-b border-border/70 px-5 py-3.5 last:border-b-0"
                        >
                          <span className="relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                            <Image
                              src={member.avatar || "/placeholder.svg"}
                              alt={member.name}
                              fill
                              className="object-cover"
                              sizes="40px"
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {member.userId ? (
                                <button
                                  type="button"
                                  title="Felhasználó részletei"
                                  onClick={() => {
                                    setActionError(null)
                                    setProfileTarget({ userId: member.userId, name: member.name, avatar: member.avatar })
                                  }}
                                  className="truncate rounded text-left text-base font-semibold text-foreground underline-offset-2 outline-none hover:text-brand-ink hover:underline focus-visible:ring-2 focus-visible:ring-brand-ink"
                                >
                                  {member.name}
                                </button>
                              ) : (
                                <p className="truncate text-base font-semibold text-foreground">{member.name}</p>
                              )}
                              {member.status !== "active" ? (
                                <Badge className="border-0 bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">Meghívó elküldve</Badge>
                              ) : member.id === "captain" ? (
                                <Badge className="border-0 bg-brand text-white hover:bg-brand">Kapitány</Badge>
                              ) : member.role && member.role !== "Csapattag" ? (
                                <Badge className="border-0 bg-emerald-100 text-emerald-800 dark:bg-success-soft dark:text-success-ink">{member.role}</Badge>
                              ) : null}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
                              <span className="truncate" title={member.email}>{member.email}</span>
                              {member.status === "active" && member.phone ? (
                                <a
                                  href={`tel:${member.phone.replace(/\s/g, "")}`}
                                  className="inline-flex items-center gap-1 transition-colors hover:text-brand-ink"
                                  aria-label={`${member.name} telefonszáma: ${member.phone}`}
                                >
                                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{member.phone}</span>
                                </a>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {member.status === "invited" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-9 border-brand/40 px-3 text-sm font-medium text-brand-ink hover:bg-brand-soft hover:text-brand-ink"
                                disabled={resendingEmail !== null}
                                onClick={() => void resendInvitation(member)}
                              >
                                {resendingEmail === member.email ? "Küldés..." : "Újraküldés"}
                              </Button>
                            ) : null}
                            {member.id !== "captain" ? (
                            <button
                              type="button"
                              aria-label={`Eltávolítás: ${member.name}`}
                              title="Tag eltávolítása"
                              onClick={() => handleRemoveTeamMember(member.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-destructive"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ),
                )}
                {teamMembers.length === 0 ? (
                  <p className="border-t border-border/70 px-5 py-4 text-sm text-muted-foreground">
                    Még nincs más csapattag. A Meghívás gombnál egyetlen linkkel az egész csapatodat meghívhatod.
                  </p>
                ) : null}
              </>
            )}

            {visibleFormerMembers.length > 0 ? (
              <>
                <button
                  type="button"
                  aria-expanded={showFormerMembers}
                  onClick={() => setShowFormerMembers((prev) => !prev)}
                  className="flex w-full items-center justify-between border-t border-border bg-secondary/30 px-5 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary/50"
                >
                  <span>Korábbi tagok ({visibleFormerMembers.length})</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${showFormerMembers ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {showFormerMembers
                  ? visibleFormerMembers.map((member) => (
                      <div key={member.id} className="flex items-center gap-4 border-t border-border/70 px-5 py-3 opacity-80">
                        <span className="relative flex h-9 w-9 shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                          <Image src={member.avatar || "/placeholder.svg"} alt={member.name} fill className="object-cover" sizes="36px" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            title="Felhasználó részletei"
                            onClick={() => {
                              setActionError(null)
                              setProfileTarget({ userId: member.userId, name: member.name, avatar: member.avatar })
                            }}
                            className="block max-w-full truncate rounded text-left text-sm font-medium text-foreground underline-offset-2 outline-none hover:text-brand-ink hover:underline focus-visible:ring-2 focus-visible:ring-brand-ink"
                          >
                            {member.name}
                          </button>
                          <p className="truncate text-xs text-muted-foreground" title={member.email}>{member.email}</p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-9 shrink-0 border-brand/40 px-3 text-sm font-medium text-brand-ink hover:bg-brand-soft hover:text-brand-ink"
                          disabled={reactivatingMemberId !== null}
                          onClick={() => void reactivateFormerMember(member.id)}
                        >
                          {reactivatingMemberId === member.id ? "Küldés..." : "Visszahívás"}
                        </Button>
                      </div>
                    ))
                  : null}
              </>
            ) : null}
          </div>
        </section>
        </div>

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
                                <p className="px-5 py-4 text-center text-sm text-muted-foreground">Betöltés...</p>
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
                                      ? "Betöltés..."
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

        <div
          id="dashboard-panel-listings"
          role="tabpanel"
          aria-labelledby="dashboard-tab-listings"
          hidden={activeDashboardTab !== "listings"}
        >
          <section className="mb-10" aria-labelledby="active-listings">
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-brand-line bg-brand-soft px-5 py-3">
              <h2 id="active-listings" className="text-base font-semibold text-brand-ink">
                Hirdetéseim <span className="font-normal text-muted-foreground">· {listings.filter((listing) => listing.isActive && !listing.isHistorical).length}</span>
              </h2>
              <Button
                type="button"
                className="h-10 bg-brand! font-semibold text-white! hover:bg-brand/90!"
                onClick={() => openModal("listing")}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Hirdetés feladása
              </Button>
            </div>
            <div>
            {pendingCountsError ? (
              <div role="alert" className="m-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                <span>{pendingCountsError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7"
                  onClick={() => setListingsRefreshKey((key) => key + 1)}
                >
                  Újrapróbálás
                </Button>
              </div>
            ) : null}
            <div>
              <div className={loadingListings || listingsLoadError || displayedListings.length === 0 ? "flex flex-col gap-3 p-3" : "flex flex-col"}>
              {loadingListings ? (
                <>
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="rounded-xl border border-border bg-card p-4">
                      <Skeleton className="h-5 w-3/4" />
                      <div className="mt-3 flex gap-4">
                        <Skeleton className="h-3.5 w-24" />
                        <Skeleton className="h-3.5 w-20" />
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Skeleton className="h-5 w-16 rounded-md" />
                        <Skeleton className="h-5 w-16 rounded-md" />
                      </div>
                    </div>
                  ))}
                </>
              ) : listingsLoadError ? (
                <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                  <p>{listingsLoadError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => setListingsRefreshKey((key) => key + 1)}
                  >
                    Újrapróbálás
                  </Button>
                </div>
              ) : listings.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center">
                  <Anchor className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-foreground">Még nincs hirdetésed</p>
                    <p className="mt-1 text-sm text-muted-foreground">Add fel első szabad helyed, hogy elérhető legyen a vitorlázók számára.</p>
                  </div>
                </div>
              ) : displayedListings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
                  Most nincs nyitott hirdetésed. A korábbiakat lent találod.
                </div>
              ) : (
                // eslint-disable-next-line react-hooks/refs -- rajzoláskor olvassuk, mint eddig; a ref minden változását állapotfrissítés is követi
                displayedListings.map((listing) => {
                const isOpen = listing.id === selected.id
                const count = livePendingCount(listing)
                const chip = listing.isCancelled ? "Elmaradt" : !listing.isActive ? "Lezárt" : listing.isHistorical ? "Lejárt" : null
                const actionsDisabled = listingMutatingId !== null || applicantMutationRef.current.size > 0
                const actionButton = "flex h-[58px] flex-col items-center justify-center gap-1 rounded-lg border border-border bg-card text-[13px] font-semibold leading-tight text-brand-ink transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-brand-ink disabled:cursor-not-allowed disabled:opacity-50 sm:h-11 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm"
                return (
                  <div
                    key={listing.id}
                    className={`border-b border-border/70 border-l-4 last:border-b-0 ${isOpen ? "border-l-brand bg-brand-soft" : "border-l-transparent"}`}
                  >
                  <div className={isOpen ? "bg-card" : ""}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleListing(listing.id)}
                      className={`flex w-full items-start gap-2.5 py-4 pl-3.5 pr-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ink sm:pl-5 sm:pr-4 ${isOpen ? "" : "hover:bg-secondary/40"}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className={`min-w-0 break-words text-[17px] font-semibold leading-snug ${listing.isHistorical ? "text-muted-foreground" : "text-foreground"}`}>{listing.event}</span>
                          {chip ? <Badge className="border-0 bg-secondary text-secondary-foreground hover:bg-secondary">{chip}</Badge> : null}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">{listingWhenAndWhere(listing)}</span>
                        {isOpen ? <span className="mt-0.5 block text-sm text-foreground/80">{listingWanted(listing)}</span> : null}
                      </span>
                      {count > 0 && !isOpen && !listing.isHistorical ? (
                        <span className="mt-0.5 shrink-0 rounded-full bg-brand-orange px-2.5 py-0.5 text-[13px] font-semibold text-brand-orange-foreground">
                          {count} új<span className="sr-only"> jelentkező</span>
                        </span>
                      ) : null}
                      <ChevronDown className={`mt-0.5 h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180 text-brand-ink" : "text-muted-foreground"}`} aria-hidden="true" />
                    </button>
                    {!isOpen ? null : listing.isHistorical ? (
                      <div className="grid grid-cols-3 gap-2 px-3.5 pb-3.5 sm:flex sm:px-5">
                        <button type="button" disabled={actionsDisabled} onClick={() => setConfirmDeleteId(listing.id)} className={actionButton}>
                          <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                          Törlés
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 px-3.5 pb-3.5 sm:flex sm:px-5">
                        <button type="button" onClick={() => void shareListing(listing)} className={actionButton}>
                          <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
                          Megosztás
                        </button>
                        <button type="button" disabled={actionsDisabled} onClick={() => setEditingListingId(listing.id)} className={actionButton}>
                          <PencilLine className="h-[18px] w-[18px]" aria-hidden="true" />
                          Szerkesztés
                        </button>
                        <button type="button" disabled={actionsDisabled} onClick={() => setConfirmArchiveId(listing.id)} className={actionButton}>
                          <Archive className="h-[18px] w-[18px]" aria-hidden="true" />
                          Lezárás
                        </button>
                      </div>
                    )}
                  </div>
                  {isOpen ? (
                    <div className="border-t border-brand-line px-3.5 pb-4 pt-3.5 sm:px-5">
                      {selected.isHistorical ? (
                        <p role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                          {selected.isCancelled ? "Ennek a hirdetésnek az eseménye elmaradt." : "Ez a hirdetés lezárt vagy lejárt."} A jelentkezések megmaradnak megtekintésre, de új döntést már nem lehet rögzíteni.
                        </p>
                      ) : null}
                      {!applicantsLoading && !applicantsLoadError && selected.applicants.length > 0 ? (
                        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2.5">
                          <div role="tablist" aria-label="Jelentkezők szűrése" className="flex flex-wrap gap-1.5">
                            {([
                              ["pending", "Új"],
                              ["accepted", "Elfogadott"],
                              ["rejected", "Elutasított"],
                            ] as const).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                role="tab"
                                aria-selected={activeApplicantFilter === key}
                                onClick={() => {
                                  setPinnedApplicantIds([])
                                  setApplicantFilter(key)
                                  setApplicantLimit(APPLICANT_PAGE_SIZE)
                                }}
                                className={`h-11 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-ink ${
                                  activeApplicantFilter === key
                                    ? "bg-brand text-white"
                                    : "bg-card text-foreground/80 hover:bg-card/70"
                                }`}
                              >
                                {label}
                                {applicantCounts[key] > 0 ? (
                                  <>
                                    {" · "}
                                    <span className={key === "pending" && activeApplicantFilter !== key ? "rounded-full bg-brand-orange px-1.5 font-bold text-brand-orange-foreground" : ""}>{applicantCounts[key]}</span>
                                  </>
                                ) : null}
                              </button>
                            ))}
                          </div>
                          {!selected.isHistorical ? (
                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground/80">
                              <input
                                type="checkbox"
                                checked={shareContactOnAccept}
                                onChange={(event) => updateShareContactOnAccept(event.target.checked)}
                                className="h-4 w-4 accent-brand-ink"
                              />
                              Elfogadáskor az elérhetőségeimet is megosztom
                            </label>
                          ) : null}
                          {selected.applicants.length > 10 ? (
                            <input
                              type="search"
                              value={applicantSearch}
                              onChange={(event) => {
                                setApplicantSearch(event.target.value)
                                setApplicantLimit(APPLICANT_PAGE_SIZE)
                              }}
                              placeholder="Keresés névre"
                              aria-label="Jelentkező keresése névre"
                              className="ml-auto h-9 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand-ink sm:w-56"
                            />
                          ) : null}
                        </div>
                      ) : null}
                      <div className="flex flex-col">
                        {applicantsLoading ? (
                  <div role="status" className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
                    Jelentkezők betöltése...
                  </div>
                ) : applicantsLoadError ? (
                  <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                    <p>{applicantsLoadError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      onClick={() => setListingsRefreshKey((key) => key + 1)}
                    >
                      Újrapróbálás
                    </Button>
                  </div>
                ) : visibleApplicants.map((applicant) => {
                  const status = statuses[applicant.id] ?? "pending"
                  const isSaving = statusSaving[applicant.id] ?? false
                  const matchingEvent = events.find((event) => isMatchingListingToEvent(selected, event))
                  const isAlreadyInEvent = Boolean(
                    matchingEvent?.participants.some((participant) => participant.userId === applicant.userId),
                  )
                  const applicantTeamStatus = findTeamMember(applicant.userId, applicant.email)?.status ?? null
                  const isAlreadyTeamMember = applicantTeamStatus === "active"
                  const isInvitedToTeam = applicantTeamStatus === "invited"
                  const isAddingToTeam = addingTeamMemberApplicantId === applicant.id
                  const message = splitApplicationMessage(applicant.applicationMessage)
                  const hasPhoto = Boolean(applicant.avatar) && applicant.avatar !== "/placeholder.svg"
                  return (
                    <div
                      key={applicant.id}
                      className="border-b border-border/70 py-3.5 last:border-b-0 last:pb-0"
                    >
                      <div className="grid grid-cols-1 items-center gap-x-4 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <div className="flex min-w-0 items-center gap-3 text-left">
                        {hasPhoto ? (
                        <button
                          type="button"
                          onClick={() => setPhotoPreview({ src: applicant.avatar, name: applicant.name })}
                          aria-label={`Profilkép megnyitása: ${applicant.name}`}
                          title="Profilkép megnyitása"
                          className="relative h-[46px] w-[46px] shrink-0 overflow-hidden rounded-full ring-1 ring-border transition-shadow hover:ring-2 hover:ring-brand focus-visible:outline-2 focus-visible:outline-brand-ink"
                        >
                          <Image src={applicant.avatar} alt="" fill className="object-cover" sizes="46px" />
                        </button>
                        ) : (
                        <span aria-hidden="true" className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-card text-[15px] font-semibold text-brand-ink">
                          {applicant.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}
                        </span>
                        )}
                        <div className="min-w-0">
                          <h3 className="break-words text-base font-semibold leading-snug text-foreground">{applicant.name}</h3>
                          <p className="text-sm text-foreground/80">
                            {[applicant.age ? `${applicant.age} éves` : null, applicant.level, message.role?.toLowerCase()].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      </div>

                      {message.text ? (
                        <p className="whitespace-pre-line break-words text-[15px] leading-normal text-foreground/90 sm:col-span-2 sm:pl-[58px]">
                          {message.text}
                        </p>
                      ) : null}

                      {status === "pending" && !selected.isHistorical ? (
                        <div className="grid grid-cols-2 gap-2 sm:col-start-2 sm:row-start-1">
                          <Button
                            type="button"
                            onClick={() => void decide(applicant.id, "accepted")}
                            disabled={isSaving || listingMutatingId === selected.id}
                            aria-label={`Jelentkező elfogadása: ${applicant.name}`}
                            title={shareContactOnAccept
                              ? "Elfogadás: látni fogjátok egymás elérhetőségét"
                              : "Elfogadás: látni fogod az elérhetőségét"}
                            className="h-12 bg-brand! text-[15px] font-semibold text-white! hover:bg-brand/90! sm:h-10 sm:px-4 sm:text-sm"
                          >
                            Elfogadás
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void decide(applicant.id, "rejected")}
                            disabled={isSaving || listingMutatingId === selected.id}
                            aria-label={`Jelentkező elutasítása: ${applicant.name}`}
                            className="h-12 bg-card text-[15px] font-semibold text-brand-ink sm:h-10 sm:px-4 sm:text-sm"
                          >
                            Elutasítás
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 sm:col-start-2 sm:row-start-1">
                          <Badge
                            className={
                              status === "accepted"
                                ? "border-0 bg-emerald-700 text-white"
                                : status === "pending"
                                  ? "border-0 bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"
                                  : "border-0 bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-200"
                            }
                          >
                            {status === "pending" ? (
                              "Függőben"
                            ) : status === "accepted" ? (
                              "Elfogadva"
                            ) : (
                              <>
                                <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                Elutasítva
                              </>
                            )}
                          </Badge>
                          {status === "accepted" && !selected.isHistorical ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={isSaving}
                              onClick={() => setConfirmRevokeApplicantId(applicant.id)}
                              aria-label={`Elfogadás visszavonása: ${applicant.name}`}
                              title="Elfogadás visszavonása"
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                              Visszavonás
                            </Button>
                          ) : null}
                          {status === "rejected" && !selected.isHistorical ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isSaving || listingMutatingId === selected.id}
                              onClick={() => void decide(applicant.id, "pending")}
                              aria-label={`Elutasítás visszavonása: ${applicant.name}`}
                              title="Jelentkezés újra elbírálása"
                            >
                              <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                              Újra elbírálom
                            </Button>
                          ) : null}
                        </div>
                      )}
                      </div>
                      {status === "accepted" ? (
                      <div className="mt-3 sm:pl-[58px]">
                      <div className="overflow-hidden rounded-lg bg-card/70">
                        <div className="p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={`tel:${applicant.phone.replace(/\s/g, "")}`}
                              className="inline-flex min-w-0 items-center gap-2 text-sm text-foreground underline-offset-2 transition-colors hover:text-emerald-800 hover:underline dark:hover:text-success-ink"
                            >
                              <Phone className="h-4 w-4 shrink-0 text-emerald-700 dark:text-success-ink" aria-hidden="true" />
                              <span className="truncate">{applicant.phone}</span>
                            </a>
                            <a
                              href={`mailto:${applicant.email}`}
                              className="inline-flex min-w-0 items-center gap-2 text-sm text-foreground underline-offset-2 transition-colors hover:text-emerald-800 hover:underline dark:hover:text-success-ink"
                            >
                              <Mail className="h-4 w-4 shrink-0 text-emerald-700 dark:text-success-ink" aria-hidden="true" />
                              <span className="truncate">{applicant.email}</span>
                            </a>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/70 pt-3">
                            {applicant.contactShared ? (
                              <span className="inline-flex h-9 items-center gap-1.5 text-sm font-medium text-emerald-800 dark:text-success-ink">
                                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                                Elérhetőségeid megosztva
                              </span>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => void shareCaptainContact(applicant.id)}
                                disabled={contactSharingId === applicant.id}
                                className="h-9 bg-brand! px-3 text-white! hover:bg-brand/90!"
                              >
                                <Share2 className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                                {contactSharingId === applicant.id ? "Megosztás..." : "Elérhetőségeim megosztása"}
                              </Button>
                            )}
                            <span className="min-w-0 flex-[1_1_12rem] text-xs text-foreground/70">
                              {applicant.contactShared
                                ? "A jelentkező látja a telefonszámodat és az e-mail címedet."
                                : "A jelentkező megkapja a telefonszámodat és az e-mail címedet."}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={applicant.contactShared && !applicantTeamStatus ? "default" : "outline"}
                              disabled={isAddingToTeam || applicantTeamStatus !== null}
                              onClick={() => void inviteApplicantToTeam(applicant.id)}
                              className={`h-9 px-3 disabled:opacity-100 ${
                                applicant.contactShared && !applicantTeamStatus ? "bg-brand! text-white! hover:bg-brand/90!" : ""
                              }`}
                            >
                              {applicantTeamStatus ? (
                                <Check className="mr-2 h-4 w-4 shrink-0 text-emerald-700 dark:text-success-ink" aria-hidden="true" />
                              ) : (
                                <Users className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                              )}
                              {isAddingToTeam
                                ? "Küldés..."
                                : isAlreadyTeamMember
                                  ? "Már csapattag"
                                  : isInvitedToTeam
                                    ? "Meghívva a csapatba"
                                    : "Meghívás a csapatba"}
                            </Button>
                            {matchingEvent ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isAlreadyInEvent}
                                onClick={() => void addAcceptedApplicantToEvent(applicant.id)}
                                className="h-9 px-3 disabled:opacity-100"
                              >
                                {isAlreadyInEvent ? (
                                  <Check className="mr-2 h-4 w-4 shrink-0 text-emerald-700 dark:text-success-ink" aria-hidden="true" />
                                ) : (
                                  <CalendarDays className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                                )}
                                {isAlreadyInEvent ? "Már az eseményen" : "Hozzáadás az eseményhez"}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      </div>
                      ) : null}
                    </div>
                  )
                })}
                      {!applicantsLoading && !applicantsLoadError && filteredApplicants.length > visibleApplicants.length ? (
                        <Button
                          type="button"
                          variant="outline"
                          className="mt-3 w-full bg-card"
                          onClick={() => setApplicantLimit((limit) => limit + APPLICANT_PAGE_SIZE)}
                        >
                          További jelentkezők ({filteredApplicants.length - visibleApplicants.length})
                        </Button>
                      ) : null}
                      {!applicantsLoading && !applicantsLoadError && selected.applicants.length > 0 && filteredApplicants.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                          {normalizedApplicantSearch ? "Nincs találat." : "Ebben a kategóriában nincs jelentkező."}
                        </p>
                      ) : null}
                                      {!applicantsLoading && !applicantsLoadError && selected.applicants.length === 0 && (
                <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
                  <p className="text-sm text-muted-foreground">Erre a hirdetésre még nincs jelentkező.</p>
                </div>
              )}
                      </div>
                    </div>
                  ) : null}
                  </div>
                )
              })
              )}
              </div>
              {previousListingsCount > 0 ? (
                <button
                  type="button"
                  aria-expanded={showPreviousListings}
                  onClick={() => {
                    if (showPreviousListings && selected.isHistorical) {
                      setSelectedId("")
                    }
                    setShowPreviousListings((previous) => !previous)
                  }}
                  className="flex min-h-12 w-full items-center justify-between border-t border-border bg-secondary/30 px-5 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary/50"
                >
                  <span>Korábbi hirdetések ({previousListingsCount})</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${showPreviousListings ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            </div>
            </div>
          </section>
        </div>
      </>
        ) : (
          <div className="flex min-h-[60vh] items-center justify-center rounded-3xl border border-border bg-card p-10 text-center shadow-sm">
            <div className="flex flex-col items-center gap-6">
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 text-primary">
                <ShipWheel className="h-10 w-10" aria-hidden="true" />
              </span>
              <div className="space-y-3">
                <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground">
                  Üdvözlünk a fedélzeten, Kapitány!
                </h1>
                <p className="max-w-xl text-sm leading-7 text-muted-foreground">
                  A legénység toborzásához először add meg a hajód alapvető adatait.
                </p>
              </div>
              <Button
                size="lg"
                className="h-14 bg-brand! text-white! hover:bg-brand/90!"
                onClick={() => setIsBoatModalOpen(true)}
              >
                + Új hajó hozzáadása
              </Button>
            </div>
          </div>
        )}
      </main>

      <BoatRegistrationModal
        open={isBoatModalOpen}
        mode={boatModalMode}
        existingBoat={boat}
        onOpenChange={(open) => {
          setIsBoatModalOpen(open)
          if (!open) {
            setBoatModalMode("create")
          }
        }}
        onBoatSaved={(savedBoat) => {
          setBoat(savedBoat)
          setHasBoat(true)
        }}
      />

      <Dialog open={!!photoPreview} onOpenChange={(open) => { if (!open) setPhotoPreview(null) }}>
        <DialogContent className="max-w-md gap-0 overflow-hidden rounded-2xl p-0">
          {photoPreview ? (
            <>
              <DialogTitle className="sr-only">{photoPreview.name}</DialogTitle>
              <div className="relative aspect-square w-full bg-muted">
                <Image src={photoPreview.src} alt={photoPreview.name} fill className="object-cover" sizes="448px" />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
      <Dialog open={!!profileTarget} onOpenChange={(open) => { if (!open) setProfileTarget(null) }}>
        <DialogContent className="max-w-md gap-0 rounded-2xl p-0">
          {profileTarget ? (() => {
            const row = profileDetails.row
            const teamMember = findTeamMember(profileTarget.userId, String(row?.email ?? ""))
            const isCaptainProfile = profileTarget.userId === user?.id
            const isActiveTeamMember = teamMember?.status === "active"
            const name = row?.full_name || profileTarget.name
            const email = row?.email || teamMember?.email || ""
            const phone = row?.phone || teamMember?.phone || ""
            const birthdateValue = row?.birthdate ?? row?.birth_date ?? row?.date_of_birth
            const age = birthdateValue ? calculateAge(String(birthdateValue)) : undefined
            const level = row?.level ? experienceLevelLabel(row.level) : null
            const bio = [row?.bio, row?.about, row?.description].find((value) => typeof value === "string" && value.trim())
            const isAdding = addingTeamMemberApplicantId === profileDetails.applicationId
            const todayKey = getTodayKey()
            const statusOf = (event: EventItem) => event.participants.find((item) => item.userId === profileTarget.userId)?.status
            const upcomingParticipation = events
              .filter((event) => (event.endDate || event.startDate) >= todayKey && statusOf(event))
              .sort((first, second) => first.startDate.localeCompare(second.startDate))
            const pastParticipation = events
              .filter((event) => (event.endDate || event.startDate) < todayKey && statusOf(event) === "confirmed")
              .sort((first, second) => second.startDate.localeCompare(first.startDate))
              .slice(0, 5)
            const statusLabels = {
              confirmed: { label: "Részt vesz", className: "text-emerald-700 dark:text-success-ink" },
              pending: { label: "Nem döntött", className: "text-muted-foreground" },
              declined: { label: "Nem vesz részt", className: "text-rose-700 dark:text-rose-300" },
              unset: { label: "Nem döntött", className: "text-muted-foreground" },
            } as const
            const renderParticipation = (event: EventItem, showStatus: boolean) => {
              const status = statusLabels[statusOf(event) ?? "unset"]
              return (
                <li key={event.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{event.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{event.date} · {event.location}</p>
                  </div>
                  {showStatus ? (
                    <span className={`shrink-0 text-xs font-medium ${status.className}`}>{status.label}</span>
                  ) : null}
                </li>
              )
            }
            return (
              <div>
                <div className="flex items-center gap-4 border-b border-brand-line bg-brand-soft px-6 py-5">
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full ring-2 ring-card">
                    <Image
                      src={resolveAvatarUrl(row) !== "/placeholder.svg" ? resolveAvatarUrl(row) : profileTarget.avatar || "/placeholder.svg"}
                      alt={name}
                      fill
                      className="object-cover"
                      sizes="64px"
                    />
                  </span>
                  <DialogHeader className="min-w-0 gap-1">
                    <DialogTitle className="truncate text-xl font-bold tracking-tight text-brand-ink">{name}</DialogTitle>
                    <DialogDescription className="sr-only">Felhasználói profil és kapcsolattartási adatok</DialogDescription>
                    <div className="flex flex-wrap items-center gap-2">
                        {isCaptainProfile ? (
                          <Badge className="border-0 bg-brand text-white">Kapitány</Badge>
                        ) : isActiveTeamMember ? (
                          <Badge className="border-0 bg-emerald-600 text-white dark:bg-emerald-700">{teamMember?.role || "Csapattag"}</Badge>
                        ) : teamMember ? (
                          <Badge className="border-0 bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">Meghívva</Badge>
                        ) : (
                          <Badge variant="outline">Nem csapattag</Badge>
                        )}
                        {level ? <Badge className="border-0 bg-card text-brand-ink">{level}</Badge> : null}
                        {age ? <span className="text-xs text-muted-foreground">{age} éves</span> : null}
                    </div>
                  </DialogHeader>
                </div>

                <div className="space-y-6 px-6 py-5">
                  {profileDetails.loading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="mb-2 text-sm font-semibold text-foreground">Kapcsolat</p>
                        <div className="space-y-1.5 text-sm">
                          {email ? (
                            <a href={`mailto:${email}`} className="flex items-center gap-2 text-foreground/80 hover:text-brand-ink hover:underline">
                              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span className="truncate">{email}</span>
                            </a>
                          ) : null}
                          {phone ? (
                            <a href={`tel:${phone}`} className="flex items-center gap-2 text-foreground/80 hover:text-brand-ink hover:underline">
                              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                              {phone}
                            </a>
                          ) : null}
                          {!email && !phone ? <p className="text-muted-foreground">Nincs megadott elérhetőség.</p> : null}
                        </div>
                      </div>

                      {bio ? (
                        <div>
                          <p className="mb-1 text-sm font-semibold text-foreground">Bemutatkozás</p>
                          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/80">{String(bio)}</p>
                        </div>
                      ) : null}

                      <div>
                        <p className="mb-1 text-sm font-semibold text-foreground">Közelgő események</p>
                        {upcomingParticipation.length > 0 ? (
                          <ul className="divide-y divide-border/70">
                            {upcomingParticipation.map((event) => renderParticipation(event, true))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">Nincs közelgő esemény.</p>
                        )}
                      </div>

                      <div className="border-t border-border/70 pt-5">
                        <p className="mb-1 text-sm font-semibold text-foreground">Legutóbbi részvételek</p>
                        {pastParticipation.length > 0 ? (
                          <ul className="divide-y divide-border/70">
                            {pastParticipation.map((event) => renderParticipation(event, false))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">Még nem vett részt eseményen.</p>
                        )}
                      </div>

                      {!isCaptainProfile && !teamMember ? (
                        <div className="rounded-xl border border-border bg-secondary/40 p-4">
                          {profileDetails.applicationId ? (
                            <>
                              <p className="mb-3 text-sm text-foreground/80">Ez a felhasználó nem tagja a csapatnak.</p>
                              <Button
                                type="button"
                                className="h-10 w-full bg-brand! font-semibold text-white! hover:bg-brand/90!"
                                disabled={isAdding}
                                onClick={() => void inviteApplicantToTeam(profileDetails.applicationId as string, {
                                  userId: profileTarget.userId,
                                  name,
                                  email,
                                  avatar: profileTarget.avatar,
                                })}
                              >
                                <UserPlus className="h-4 w-4" aria-hidden="true" />
                                {isAdding ? "Küldés..." : "Meghívás a csapatba"}
                              </Button>
                            </>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {formerMembers.some((member) => member.userId === profileTarget.userId)
                                ? "Korábbi csapattag. A Csapat fülön, a korábbi tagok között hívhatod vissza."
                                : "A csapatba akkor hívhatod meg, ha a Hirdetések fülön elfogadtad a jelentkezését."}
                            </p>
                          )}
                        </div>
                      ) : null}
                      {actionError ? <p role="alert" className="text-sm text-destructive">{actionError}</p> : null}
                    </>
                  )}
                </div>
              </div>
            )
          })() : (
            <DialogHeader className="sr-only">
              <DialogTitle>Felhasználó részletei</DialogTitle>
              <DialogDescription>Felhasználói profil</DialogDescription>
            </DialogHeader>
          )}
        </DialogContent>
      </Dialog>
      {isInviteModalOpen && boat?.id ? (
        <InviteDialog
          boatId={boat.id}
          boatName={boat.name}
          activeEmails={teamMembers.filter((member) => member.status === "active").map((member) => member.email.toLowerCase())}
          onInvited={(email) => showInvitedMember({
            userId: "",
            name: formerMembers.find((member) => member.email.toLowerCase() === email)?.name ?? nameFromEmail(email),
            email,
            avatar: "/placeholder.svg",
          })}
          onClose={() => setIsInviteModalOpen(false)}
        />
      ) : null}
      {(() => {
        const listing = listings.find((item) => item.id === editingListingId)
        if (!listing) return null
        const event = events.find((item) => isMatchingListingToEvent(listing, item))
        return (
          <ListingEditDialog
            key={listing.id}
            listing={listing}
            pendingCount={livePendingCount(listing)}
            hasApplicants={listing.applicants.some((applicant) => statuses[applicant.id] !== "rejected") || livePendingCount(listing) > 0}
            onSaved={(ad, applicants) => {
              setListings((previous) => previous.map((item) => (item.id === listing.id ? toListing(ad, item.applicants) : item)))
              setEditingListingId(null)
              setActionError(null)
              setActionNotice(["A hirdetést frissítettük.", applicantsToldText(applicants)].filter(Boolean).join(" "))
            }}
            onEditEvent={event && listing.eventId ? () => openEditEventModal(event) : null}
            onDelete={() => setConfirmDeleteId(listing.id)}
            onClose={() => setEditingListingId(null)}
          />
        )
      })()}
      <Dialog open={!!confirmEventDeleteId} onOpenChange={(open) => { if (!open) setConfirmEventDeleteId(null) }}>
        <DialogContent className="max-w-sm gap-0 rounded-2xl p-0">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Esemény törlése
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                Biztosan törölni szeretnéd az eseményt? A törlés végleges, a csapat válaszai is elvesznek. A csapat és a résztvevők a csengőben és levélben is megtudják, hogy elmarad.
                {openListingOf(confirmEventDeleteId) ? " A hozzá tartozó hirdetésed lezárul, és a jelentkezők is levelet kapnak." : null}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                disabled={deletingEventId !== null}
                onClick={() => setConfirmEventDeleteId(null)}
              >
                Mégse
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                disabled={deletingEventId !== null}
                onClick={() => confirmEventDeleteId && void deleteEvent(confirmEventDeleteId)}
              >
                {deletingEventId ? "Törlés..." : "Igen, törlöm"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!eventApplicantToRemove}
        onOpenChange={(open) => {
          const mutationKey = eventApplicantToRemove
            ? `${eventApplicantToRemove.eventId}:${eventApplicantToRemove.userId}`
            : ""
          if (!open && !participantSaving[mutationKey]) setEventApplicantToRemove(null)
        }}
      >
        <DialogContent className="max-w-sm gap-0 rounded-2xl p-0">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Jelentkező eltávolítása az eseményről
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                {eventApplicantToRemove
                  ? `${eventApplicantToRemove.name} lekerül erről az eseményről. A hirdetésre beadott jelentkezése ettől még megmarad.`
                  : "A jelentkező lekerül az eseményről, de a hirdetésre beadott jelentkezése megmarad."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={Boolean(eventApplicantToRemove && participantSaving[`${eventApplicantToRemove.eventId}:${eventApplicantToRemove.userId}`])}
                onClick={() => setEventApplicantToRemove(null)}
              >
                Mégse
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="flex-1"
                disabled={Boolean(eventApplicantToRemove && participantSaving[`${eventApplicantToRemove.eventId}:${eventApplicantToRemove.userId}`])}
                onClick={async () => {
                  if (!eventApplicantToRemove) return
                  const removed = await setEventParticipantStatus(
                    eventApplicantToRemove.eventId,
                    eventApplicantToRemove.userId,
                    null,
                  )
                  if (removed) setEventApplicantToRemove(null)
                }}
              >
                {eventApplicantToRemove && participantSaving[`${eventApplicantToRemove.eventId}:${eventApplicantToRemove.userId}`]
                  ? "Eltávolítás..."
                  : "Eltávolítás"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!confirmRevokeApplicantId}
        onOpenChange={(open) => { if (!open && !statusSaving[confirmRevokeApplicantId ?? ""]) setConfirmRevokeApplicantId(null) }}
      >
        <DialogContent className="max-w-sm gap-0 rounded-2xl p-0">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Elfogadás visszavonása
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                {(() => {
                  const applicant = selected.applicants.find((item) => item.id === confirmRevokeApplicantId)
                  return applicant
                    ? `Visszavonod ${applicant.name} elfogadását? A jelentkezés újra elbírálás alá kerül, a megosztott elérhetőségeid eltűnnek nála, és ha az eseményhez is hozzáadtad, onnan is lekerül.`
                    : "A jelentkezés újra elbírálás alá kerül, a megosztott elérhetőségeid eltűnnek, és az eseményről is lekerül."
                })()}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={!!statusSaving[confirmRevokeApplicantId ?? ""]}
                onClick={() => setConfirmRevokeApplicantId(null)}
              >
                Mégse
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="flex-1"
                disabled={!!statusSaving[confirmRevokeApplicantId ?? ""]}
                onClick={async () => {
                  if (!confirmRevokeApplicantId) return
                  await decide(confirmRevokeApplicantId, "pending")
                  setConfirmRevokeApplicantId(null)
                }}
              >
                {statusSaving[confirmRevokeApplicantId ?? ""] ? "Visszavonás..." : "Visszavonom"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmArchiveId} onOpenChange={(open) => { if (!open) setConfirmArchiveId(null) }}>
        <DialogContent className="max-w-sm gap-0 rounded-2xl p-0">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Hirdetés lezárása
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                A hirdetés lekerül a szabad helyek közül, és új jelentkezés nem érkezhet rá. Aki a linkjét megnyitja, azt látja, hogy lezártad. A jelentkezőkkel együtt a korábbi hirdetéseid között marad, de döntést már nem rögzíthetsz rajtuk. A napja után magától is lezárul.
              </DialogDescription>
            </DialogHeader>
            {actionError ? (
              <p role="alert" className="text-sm text-destructive">{actionError}</p>
            ) : null}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setConfirmArchiveId(null)}
                disabled={!!archivingId}
              >
                Mégse
              </Button>
              <Button
                type="button"
                className="flex-1 bg-brand! text-white! hover:bg-brand/90!"
                disabled={!!archivingId}
                onClick={() => confirmArchiveId && void archiveListing(confirmArchiveId)}
              >
                {archivingId ? "Lezárás..." : "Lezárom"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDeleteId} onOpenChange={(open) => { if (!open) setConfirmDeleteId(null) }}>
        <DialogContent className="max-w-sm gap-0 rounded-2xl p-0">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Hirdetés törlése
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                A hirdetés a jelentkezőivel együtt eltűnik, és a linkje sem nyílik meg többet. Ezt nem lehet visszavonni.
                {confirmDeleteId && listings.find((listing) => listing.id === confirmDeleteId)?.isActive
                  ? " Ha csak a jelentkezést szeretnéd leállítani, válaszd inkább a lezárást."
                  : null}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setConfirmDeleteId(null)}
                disabled={!!deletingId}
              >
                Mégse
              </Button>
              <Button
                className="flex-1 bg-red-600! text-white! hover:bg-red-600/90!"
                disabled={!!deletingId}
                onClick={() => confirmDeleteId && void deleteListing(confirmDeleteId)}
              >
                {deletingId ? "Törlés..." : "Törlöm"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmRemoveMemberId} onOpenChange={(open) => { if (!open) setConfirmRemoveMemberId(null) }}>
        <DialogContent className="max-w-sm gap-0 rounded-2xl p-0">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Tag eltávolítása
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                {(() => {
                  const member = teamMembers.find((item) => item.id === confirmRemoveMemberId)
                  return member
                    ? `Biztosan törölni akarod a csapatból ezt a személyt: ${member.name}? A közelgő eseményekre adott válaszai törlődnek, és értesítést kap az eltávolításról.`
                    : "Biztosan törölni akarod ezt a személyt a csapatból? A közelgő eseményekre adott válaszai törlődnek, és értesítést kap az eltávolításról."
                })()}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                disabled={removingTeamMemberId !== null}
                onClick={() => setConfirmRemoveMemberId(null)}
              >
                Mégse
              </Button>
              <Button
                className="flex-1 bg-red-600! text-white! hover:bg-red-600/90!"
                disabled={removingTeamMemberId !== null}
                onClick={confirmRemoveTeamMember}
              >
                {removingTeamMemberId ? "Eltávolítás..." : "Igen, törlöm"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isNewEventModalOpen} disablePointerDismissal onOpenChange={(open) => {
        setIsNewEventModalOpen(open)
        if (!open) {
          resetNewEventForm()
        }
      }}>
        {/* Fix fejléc és gombsor, köztük görgethető tartalom: így kis kijelzőn sem lóg ki a mentés gomb. */}
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-h-[calc(100dvh-3rem)] sm:max-w-2xl">
          <form noValidate onSubmit={handleCreateEvent} className="flex min-h-0 flex-1 flex-col">
            <div className="shrink-0 border-b border-border px-5 py-4 pr-12 sm:px-6 sm:py-5">
              <DialogHeader className="gap-1.5">
                <DialogTitle className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                  {isRaceCalendarOpen ? "Verseny kiválasztása" : "Új esemény hozzáadása"}
                </DialogTitle>
                <DialogDescription className="text-pretty leading-relaxed">
                  {isRaceCalendarOpen
                    ? "Válassz a szövetségi versenynaptárból, az esemény adatai automatikusan kitöltődnek."
                    : "Hirdetést is kapcsolhatsz hozzá, a csapatod pedig jelezheti, hogy jön-e."}
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {isRaceCalendarOpen ? (
              <RaceCalendarPicker onSelect={applyRaceFromCalendar} onClose={() => setIsRaceCalendarOpen(false)} boatType={boat?.type} />
            ) : (
            <div className="grid grid-cols-1 gap-5 px-5 py-5 sm:px-6 md:grid-cols-2">
              <div className="space-y-1.5 md:col-span-2">
                <Label id="event-type-label">Esemény típusa</Label>
                <EventTypeSelector
                  labelId="event-type-label"
                  value={newEventForm.type}
                  onChange={(type) => setNewEventForm((prev) => ({ ...prev, type }))}
                />
              </div>

              {newEventForm.type === "Verseny" ? (
                <div className="space-y-2 md:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-11 w-full justify-start gap-2 whitespace-normal py-2 text-left"
                    onClick={() => setIsRaceCalendarOpen(true)}
                  >
                    <Trophy className="h-4 w-4 shrink-0 text-brand-ink" aria-hidden="true" />
                    {selectedCalendarRace ? "Másik verseny választása a versenynaptárból" : "Kiválasztás a szövetségi versenynaptárból"}
                  </Button>
                  {selectedCalendarRace ? (
                    <p role="status" className="text-xs text-muted-foreground">
                      Kitöltve a versenynaptárból: {selectedCalendarRace.title}. Az adatokat szabadon módosíthatod.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="event-title">Esemény megnevezése</Label>
                <Input
                  id="event-title"
                  value={newEventForm.title}
                  onChange={(event) => {
                    setNewEventForm((prev) => ({ ...prev, title: event.target.value }))
                    clearEventError("title")
                  }}
                  placeholder="Pl. Balaton-felvezető verseny"
                  className="h-11"
                  aria-invalid={!!eventErrors.title}
                />
                {eventErrors.title ? <p className="text-sm text-destructive" role="alert">{eventErrors.title}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="event-start-date">Kezdő nap</Label>
                <DatePicker
                  id="event-start-date"
                  min={getTodayKey()}
                  value={newEventForm.startDate}
                  onChange={(value) => {
                    setNewEventForm((prev) => ({ ...prev, startDate: value }))
                    clearEventError("startDate")
                  }}
                  aria-invalid={!!eventErrors.startDate}
                />
                {eventErrors.startDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.startDate}</p> : null}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    id="event-multi-day"
                    type="checkbox"
                    checked={!newEventForm.oneDay}
                    onChange={(event) => {
                      setNewEventForm((prev) => ({
                        ...prev,
                        oneDay: !event.target.checked,
                        endDate: event.target.checked ? prev.endDate : "",
                      }))
                      clearEventError("endDate")
                    }}
                    className="h-4 w-4 rounded border-border text-brand-ink focus:ring-brand-ink"
                  />
                  <Label htmlFor="event-multi-day" className="cursor-pointer text-sm text-foreground">
                    Többnapos esemény
                  </Label>
                </div>
              </div>

              {/* Telefonon egymás alatt: a két nap után jön a találkozó, gépen az utolsó nap a kezdő mellé kerül. */}
              {!newEventForm.oneDay ? (
                <div className="space-y-1.5">
                  <Label htmlFor="event-end-date">Utolsó nap</Label>
                  <DatePicker
                    id="event-end-date"
                    value={newEventForm.endDate}
                    onChange={(value) => {
                      setNewEventForm((prev) => ({ ...prev, endDate: value }))
                      clearEventError("endDate")
                    }}
                    initialMonth={newEventForm.startDate || undefined}
                    min={newEventForm.startDate || getTodayKey()}
                    aria-invalid={!!eventErrors.endDate}
                  />
                  {eventErrors.endDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.endDate}</p> : null}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="event-meeting-time">
                  Találkozó <span className="font-normal text-muted-foreground">(nem kötelező)</span>
                </Label>
                <Input
                  id="event-meeting-time"
                  type="time"
                  step={300}
                  value={newEventForm.meetingTime}
                  onChange={(event) => setNewEventForm((prev) => ({ ...prev, meetingTime: event.target.value }))}
                  className="h-11"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="event-location">Helyszín</Label>
                <Input
                  id="event-location"
                  value={newEventForm.location}
                  onChange={(event) => {
                    setNewEventForm((prev) => ({ ...prev, location: event.target.value }))
                    clearEventError("location")
                  }}
                  placeholder="Pl. Balatonfüred, Déli kikötő"
                  className="h-11"
                  aria-invalid={!!eventErrors.location}
                />
                {eventErrors.location ? <p className="text-sm text-destructive" role="alert">{eventErrors.location}</p> : null}
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="event-notes">Megjegyzés</Label>
                <textarea
                  id="event-notes"
                  value={newEventForm.notes}
                  onChange={(event) => setNewEventForm((prev) => ({ ...prev, notes: event.target.value }))}
                  placeholder="Pl. Mellényt és száraz ruhát hozzatok."
                  rows={4}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-ink"
                />
              </div>
              {activeCrewCount > 0 ? (
                <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm leading-relaxed text-foreground/85 md:col-span-2">
                  {isSoon(newEventForm.startDate)
                    ? "Az esemény 3 napon belül lesz, ezért a csapatod mentés után azonnal levelet kap, és onnan válaszolhat."
                    : `A csapatod a ${nextDigestLabel()} levélben értesül az eseményről, és onnan válaszolhat.`}
                </p>
              ) : null}
            </div>
            )}
            </div>

            {!isRaceCalendarOpen ? (
              <div className="shrink-0 border-t border-border px-5 py-3 sm:px-6 sm:py-4">
                {eventErrors.submit ? <p className="mb-3 text-sm text-destructive" role="alert">{eventErrors.submit}</p> : null}
                <div className="flex items-center justify-end gap-3">
                  <Button type="button" variant="outline" disabled={eventSaveMode !== null} onClick={() => setIsNewEventModalOpen(false)}>
                    Mégse
                  </Button>
                  <Button type="submit" disabled={eventSaveMode !== null} className="bg-brand! font-semibold text-white! hover:bg-brand/90!">
                    {eventSaveMode === "create" ? "Mentés..." : "Esemény mentése"}
                  </Button>
                </div>
              </div>
            ) : null}
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditEventModalOpen} onOpenChange={(open) => {
        setIsEditEventModalOpen(open)
        if (!open) {
          setEventErrors({})
          setEditingEventId(null)
          setEditEventForm(EMPTY_EVENT_FORM)
        }
      }}>
        <DialogContent className="max-w-2xl rounded-2xl p-0">
          <form noValidate onSubmit={handleUpdateEvent} className="flex flex-col gap-0">
            <div className="border-b border-border px-6 py-5">
              <DialogHeader className="gap-2">
                <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
                  Esemény szerkesztése
                </DialogTitle>
                <DialogDescription className="text-pretty leading-relaxed">
                  Módosítsd az esemény adatait és a részleteket.
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="grid grid-cols-1 gap-5 px-5 py-5 sm:px-6 sm:py-6 md:grid-cols-2">
              <div className="space-y-1.5 md:col-span-2">
                <Label id="edit-event-type-label">Esemény típusa</Label>
                <EventTypeSelector
                  labelId="edit-event-type-label"
                  value={editEventForm.type}
                  onChange={(type) => setEditEventForm((prev) => ({ ...prev, type }))}
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="edit-event-title">Esemény megnevezése</Label>
                <Input
                  id="edit-event-title"
                  value={editEventForm.title}
                  onChange={(event) => {
                    setEditEventForm((prev) => ({ ...prev, title: event.target.value }))
                    clearEventError("title")
                  }}
                  className="h-11"
                  aria-invalid={!!eventErrors.title}
                />
                {eventErrors.title ? <p className="text-sm text-destructive" role="alert">{eventErrors.title}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-event-start-date">Kezdő nap</Label>
                <DatePicker
                  id="edit-event-start-date"
                  value={editEventForm.startDate}
                  onChange={(value) => {
                    setEditEventForm((prev) => ({ ...prev, startDate: value }))
                    clearEventError("startDate")
                  }}
                  aria-invalid={!!eventErrors.startDate}
                />
                {eventErrors.startDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.startDate}</p> : null}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    id="edit-event-multi-day"
                    type="checkbox"
                    checked={!editEventForm.oneDay}
                    onChange={(event) => {
                      setEditEventForm((prev) => ({
                        ...prev,
                        oneDay: !event.target.checked,
                        endDate: event.target.checked ? prev.endDate : "",
                      }))
                      clearEventError("endDate")
                    }}
                    className="h-4 w-4 rounded border-border text-brand-ink focus:ring-brand-ink"
                  />
                  <Label htmlFor="edit-event-multi-day" className="cursor-pointer text-sm text-foreground">
                    Többnapos esemény
                  </Label>
                </div>
              </div>

              {!editEventForm.oneDay ? (
                <div className="space-y-1.5">
                  <Label htmlFor="edit-event-end-date">Utolsó nap</Label>
                  <DatePicker
                    id="edit-event-end-date"
                    value={editEventForm.endDate}
                    onChange={(value) => {
                      setEditEventForm((prev) => ({ ...prev, endDate: value }))
                      clearEventError("endDate")
                    }}
                    initialMonth={editEventForm.startDate || undefined}
                    min={editEventForm.startDate || undefined}
                    aria-invalid={!!eventErrors.endDate}
                  />
                  {eventErrors.endDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.endDate}</p> : null}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="edit-event-meeting-time">
                  Találkozó <span className="font-normal text-muted-foreground">(nem kötelező)</span>
                </Label>
                <Input
                  id="edit-event-meeting-time"
                  type="time"
                  step={300}
                  value={editEventForm.meetingTime}
                  onChange={(event) => setEditEventForm((prev) => ({ ...prev, meetingTime: event.target.value }))}
                  className="h-11"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="edit-event-location">Helyszín</Label>
                <Input
                  id="edit-event-location"
                  value={editEventForm.location}
                  onChange={(event) => {
                    setEditEventForm((prev) => ({ ...prev, location: event.target.value }))
                    clearEventError("location")
                  }}
                  className="h-11"
                  aria-invalid={!!eventErrors.location}
                />
                {eventErrors.location ? <p className="text-sm text-destructive" role="alert">{eventErrors.location}</p> : null}
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="edit-event-notes">Megjegyzés</Label>
                <textarea
                  id="edit-event-notes"
                  value={editEventForm.notes}
                  onChange={(event) => setEditEventForm((prev) => ({ ...prev, notes: event.target.value }))}
                  rows={6}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-ink"
                />
              </div>
              {activeCrewCount > 0 ? (
                <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm leading-relaxed text-foreground/85 md:col-span-2">
                  Ha a nap, a találkozó vagy a helyszín változik, a csapatod{" "}
                  {isSoon(editEventForm.startDate) || isSoon(events.find((item) => item.id === editingEventId)?.startDate ?? "")
                    ? "azonnal levelet kap, mert az esemény 3 napon belül van."
                    : `a ${nextDigestLabel()} levélben értesül róla.`}
                </p>
              ) : null}
              {openListingOf(editingEventId) ? (
                <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm leading-relaxed text-foreground/85 md:col-span-2">
                  A hozzá tartozó hirdetésed is átíródik. Ha más lesz a nap vagy a helyszín, a jelentkezők levelet kapnak.
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-4">
              <Button
                type="button"
                variant="destructive"
                disabled={eventSaveMode !== null || deletingEventId !== null}
                onClick={() => editingEventId && setConfirmEventDeleteId(editingEventId)}
                className="h-9"
              >
                Esemény törlése
              </Button>

              <div className="flex items-center gap-3">
                <Button type="button" variant="outline" disabled={eventSaveMode !== null} onClick={() => setIsEditEventModalOpen(false)}>
                  Mégse
                </Button>
                <Button type="submit" disabled={eventSaveMode !== null} className="bg-brand! font-semibold text-white! hover:bg-brand/90!">
                  {eventSaveMode === "edit" ? "Mentés..." : "Mentés"}
                </Button>
              </div>
            </div>
            {eventErrors.submit ? <p className="px-6 pb-4 text-sm text-destructive" role="alert">{eventErrors.submit}</p> : null}
          </form>
        </DialogContent>
      </Dialog>

      {sharingListing ? <ShareListingDialog listing={sharingListing} onClose={() => setSharingListing(null)} /> : null}

      <AuthGateModal
        key={nonce}
        open={modalOpen}
        onOpenChange={setModalOpen}
        mode="skipper"
        initialView={modalView}
        boatId={boat?.id}
        boatImageUrl={boat?.original_image_url ?? boat?.image_url ?? null}
        boatDisplayName={boat?.name ?? null}
        userId={user?.id}
        prefill={listingPrefill}
        onListingCreated={() => setListingsRefreshKey((prev) => prev + 1)}
      />

      <SiteFooter />
      {actionNotice || actionError ? (
        // Nyitott ablaknál a sikeres művelet üzenete telefonon az ablak gombjait takarná, ezért olyankor nem látszik.
        <div className={`pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4 sm:bottom-6 ${actionError ? "" : "[body:has([data-slot=dialog-content])_&]:hidden"}`}>
          <div
            role={actionError ? "alert" : "status"}
            aria-live={actionError ? "assertive" : "polite"}
            aria-atomic="true"
            className={`pointer-events-auto flex w-full max-w-lg items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
              actionError
                ? "border-destructive/30 bg-card text-destructive"
                : "border-brand/30 bg-card text-foreground"
            }`}
          >
            <span>{actionError ?? actionNotice}</span>
            <button
              type="button"
              aria-label="Értesítés bezárása"
              onClick={() => {
                setActionNotice(null)
                setActionError(null)
              }}
              className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
