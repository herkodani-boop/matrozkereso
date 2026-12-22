"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { AuthGateModal } from "@/components/auth-gate-modal"
import { SiteFooter } from "@/components/site-footer"
import { isMatchingListingToEvent } from "@/components/skipper-dashboard/format-utils"
import { ShareListingDialog } from "@/components/listing/share"
import { ListingEditDialog } from "@/components/skipper-dashboard/listing-edit-dialog"
import { applicantsToldText, toListing } from "@/components/skipper-dashboard/listings"
import { BoatRegistrationModal } from "@/components/skipper-dashboard/boat-registration-modal"
import { DeleteBoatDialog } from "@/components/skipper-dashboard/delete-boat-dialog"
import { InviteDialog, nameFromEmail } from "@/components/skipper-dashboard/invite-dialog"
import { useDashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import { useActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import { useListingView } from "@/components/skipper-dashboard/use-listing-view"
import { useModals } from "@/components/skipper-dashboard/use-modals"
import { useEventActions } from "@/components/skipper-dashboard/use-event-actions"
import { useEventAttendance } from "@/components/skipper-dashboard/use-event-attendance"
import { useTeamActions } from "@/components/skipper-dashboard/use-team-actions"
import { useListingActions } from "@/components/skipper-dashboard/use-listing-actions"
import { useDeepLinks } from "@/components/skipper-dashboard/use-deep-links"
import { useJoinRequests } from "@/components/skipper-dashboard/use-join-requests"
import { useProfileDialog } from "@/components/skipper-dashboard/use-profile-dialog"
import { DashboardBodySkeleton } from "@/components/skipper-dashboard/dashboard-skeleton"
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
import { ListingsPanel } from "@/components/skipper-dashboard/listings-panel"

export function SkipperDashboard() {
  const { user } = useAuth()
  const router = useRouter()
  const [boatFromCrew, setBoatFromCrew] = useState(false)
  const data = useDashboardData(user)
  const feedback = useActionFeedback()
  const view = useListingView(data)
  const modals = useModals()
  const eventActions = useEventActions(data, feedback, user)
  const attendance = useEventAttendance(data, feedback, user)
  const team = useTeamActions(data, feedback, view.selected)
  const listingActions = useListingActions(data, view, feedback)
  const {
    setActiveDashboardTab,
    listings,
    setListings,
    setSelectedId,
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
    statuses,
    setListingsRefreshKey,
    initialTabResolvedRef,
  } = data
  const { setActionNotice, setActionError } = feedback
  const { setApplicantFilter, livePendingCount } = view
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
    isDeleteBoatOpen,
    setIsDeleteBoatOpen,
    openModal,
    openListingModalFromEvent,
  } = modals
  const { setExpandedEventId, setIsNewEventModalOpen, resetNewEventForm, openEditEventModal } = eventActions
  const { isInviteModalOpen, setIsInviteModalOpen, showInvitedMember } = team
  const {
    setConfirmDeleteId,
    editingListingId,
    setEditingListingId,
    sharingListing,
    setSharingListing,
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
    openCrewBoatForm: () => {
      setBoatModalMode("create")
      setBoatFromCrew(true)
      setIsBoatModalOpen(true)
    },
  })
  const requests = useJoinRequests(boat?.id ?? null)
  const profileDialog = useProfileDialog(listings)

  return (
    <div className="flex min-h-screen flex-col bg-secondary/40">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {boatLoading ? (
          <DashboardBodySkeleton />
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

        <ListingsPanel
          data={data}
          view={view}
          modals={modals}
          team={team}
          listingActions={listingActions}
          profileDialog={profileDialog}
        />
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
            setBoatFromCrew(false)
          }
        }}
        fromCrew={boatFromCrew}
        onBoatSaved={(savedBoat) => {
          const created = !hasBoat
          setBoat(savedBoat)
          setHasBoat(true)
          // A fejléc ("Hajóm" menüpont) oldalváltás nélkül is frissüljön.
          if (created) window.dispatchEvent(new Event("boats-updated"))
          // Aki matrózként vette fel a hajóját, a kezdőlapra megy: ott a kapitányi Első lépések vezetik tovább.
          if (created && boatFromCrew) router.push("/")
        }}
      />

      {isDeleteBoatOpen && boat ? (
        <DeleteBoatDialog
          boat={boat}
          onDeleted={(message) => {
            setIsDeleteBoatOpen(false)
            setBoat(null)
            setHasBoat(false)
            // Az előző hajó csapata, eseményei és hirdetései se maradjanak itt, ha rögtön újat vesz fel.
            setListingsRefreshKey((key) => key + 1)
            window.dispatchEvent(new Event("boats-updated"))
            setActionError(null)
            setActionNotice(message)
          }}
          onClose={() => setIsDeleteBoatOpen(false)}
        />
      ) : null}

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
