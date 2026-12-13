"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import type { ListingView } from "@/components/skipper-dashboard/use-listing-view"
import type { EventActions } from "@/components/skipper-dashboard/use-event-actions"
import type { EventAttendance } from "@/components/skipper-dashboard/use-event-attendance"
import type { TeamActions } from "@/components/skipper-dashboard/use-team-actions"
import type { ListingActions } from "@/components/skipper-dashboard/use-listing-actions"

// A törlés, lezárás, visszavonás és eltávolítás megerősítő ablakai.
export function ConfirmDialogs({
  data,
  feedback,
  view,
  eventActions,
  attendance,
  team,
  listingActions,
}: {
  data: DashboardData
  feedback: ActionFeedback
  view: ListingView
  eventActions: EventActions
  attendance: EventAttendance
  team: TeamActions
  listingActions: ListingActions
}) {
  const { listings, teamMembers } = data
  const { actionError } = feedback
  const { selected } = view
  const { deletingEventId, confirmEventDeleteId, setConfirmEventDeleteId, openListingOf, deleteEvent } = eventActions
  const { participantSaving, eventApplicantToRemove, setEventApplicantToRemove, setEventParticipantStatus } = attendance
  const { confirmRemoveMemberId, setConfirmRemoveMemberId, removingTeamMemberId, confirmRemoveTeamMember } = team
  const {
    statusSaving,
    deletingId,
    confirmDeleteId,
    setConfirmDeleteId,
    confirmArchiveId,
    setConfirmArchiveId,
    archivingId,
    confirmRevokeApplicantId,
    setConfirmRevokeApplicantId,
    deleteListing,
    archiveListing,
    decide,
  } = listingActions

  return (
    <>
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
    </>
  )
}
