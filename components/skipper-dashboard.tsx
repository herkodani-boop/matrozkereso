"use client"

import Image from "next/image"
import { useAuth } from "@/components/auth-provider"
import {
  Anchor,
  Plus,
  CalendarDays,
  Users,
  Check,
  X,
  Share2,
  Phone,
  Mail,
  Trash2,
  Archive,
  PencilLine,
  RotateCcw,
  ChevronDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthGateModal } from "@/components/auth-gate-modal"
import { SiteFooter } from "@/components/site-footer"
import { isMatchingListingToEvent } from "@/components/skipper-dashboard/format-utils"
import { splitApplicationMessage } from "@/lib/listing"
import { ShareListingDialog } from "@/components/listing/share"
import { ListingEditDialog } from "@/components/skipper-dashboard/listing-edit-dialog"
import { applicantsToldText, listingWanted, listingWhenAndWhere, toListing } from "@/components/skipper-dashboard/listings"
import { BoatRegistrationModal } from "@/components/skipper-dashboard/boat-registration-modal"
import { InviteDialog, nameFromEmail } from "@/components/skipper-dashboard/invite-dialog"
import { useDashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import { useActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import { useListingView, APPLICANT_PAGE_SIZE } from "@/components/skipper-dashboard/use-listing-view"
import { useModals } from "@/components/skipper-dashboard/use-modals"
import { useEventActions } from "@/components/skipper-dashboard/use-event-actions"
import { useEventAttendance } from "@/components/skipper-dashboard/use-event-attendance"
import { useTeamActions } from "@/components/skipper-dashboard/use-team-actions"
import { useListingActions } from "@/components/skipper-dashboard/use-listing-actions"
import { useDeepLinks } from "@/components/skipper-dashboard/use-deep-links"
import { useJoinRequests } from "@/components/skipper-dashboard/use-join-requests"
import { useProfileDialog } from "@/components/skipper-dashboard/use-profile-dialog"
import { ProfileDialogs } from "@/components/skipper-dashboard/profile-dialogs"
import { ConfirmDialogs } from "@/components/skipper-dashboard/confirm-dialogs"
import { NewEventDialog } from "@/components/skipper-dashboard/new-event-dialog"
import { EditEventDialog } from "@/components/skipper-dashboard/edit-event-dialog"
import { ActionToast } from "@/components/skipper-dashboard/action-toast"
import { BoatSummary } from "@/components/skipper-dashboard/boat-summary"
import { DashboardTabs } from "@/components/skipper-dashboard/dashboard-tabs"
import { TeamPanel } from "@/components/skipper-dashboard/team-panel"
import { BoatWelcome } from "@/components/skipper-dashboard/boat-welcome"
import { EventsPanel } from "@/components/skipper-dashboard/events-panel"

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
    formerMembers,
    setTeamError,
    events,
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
  } = data
  const { setActionNotice, setActionError } = feedback
  const {
    showPreviousListings,
    setShowPreviousListings,
    setApplicantFilter,
    setApplicantLimit,
    applicantSearch,
    setApplicantSearch,
    setPinnedApplicantIds,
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
  const { setExpandedEventId, setIsNewEventModalOpen, resetNewEventForm, openEditEventModal } = eventActions
  const {
    isInviteModalOpen,
    setIsInviteModalOpen,
    addingTeamMemberApplicantId,
    showInvitedMember,
    findTeamMember,
    inviteApplicantToTeam,
  } = team
  const {
    statusSaving,
    listingMutatingId,
    setConfirmDeleteId,
    setConfirmArchiveId,
    contactSharingId,
    editingListingId,
    setEditingListingId,
    sharingListing,
    setSharingListing,
    setConfirmRevokeApplicantId,
    shareContactOnAccept,
    applicantMutationRef,
    updateShareContactOnAccept,
    shareListing,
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
  const requests = useJoinRequests(boat?.id ?? null)
  const profileDialog = useProfileDialog(listings)
  const { setPhotoPreview } = profileDialog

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
        <BoatSummary data={data} modals={modals} />

        <DashboardTabs data={data} view={view} requests={requests} />

        <TeamPanel data={data} feedback={feedback} team={team} requests={requests} profileDialog={profileDialog} user={user} />

        <EventsPanel
          data={data}
          feedback={feedback}
          view={view}
          modals={modals}
          eventActions={eventActions}
          attendance={attendance}
          profileDialog={profileDialog}
          user={user}
        />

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
          <BoatWelcome modals={modals} />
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

      <ProfileDialogs data={data} feedback={feedback} team={team} profileDialog={profileDialog} user={user} />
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
      <ConfirmDialogs
        data={data}
        feedback={feedback}
        view={view}
        eventActions={eventActions}
        attendance={attendance}
        team={team}
        listingActions={listingActions}
      />

      <NewEventDialog data={data} eventActions={eventActions} />

      <EditEventDialog data={data} eventActions={eventActions} />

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
      <ActionToast feedback={feedback} />
    </div>
  )
}
