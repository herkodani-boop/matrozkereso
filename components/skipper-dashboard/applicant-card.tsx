"use client"

import Image from "next/image"
import { CalendarDays, Users, Check, X, Share2, Phone, Mail, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Listing } from "@/components/skipper-dashboard/types"
import { isMatchingListingToEvent } from "@/components/skipper-dashboard/format-utils"
import { splitApplicationMessage } from "@/lib/listing"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ListingView } from "@/components/skipper-dashboard/use-listing-view"
import type { TeamActions } from "@/components/skipper-dashboard/use-team-actions"
import type { ListingActions } from "@/components/skipper-dashboard/use-listing-actions"
import type { ProfileDialogState } from "@/components/skipper-dashboard/use-profile-dialog"
import { UserSafetyButton } from "@/components/user-safety/user-safety-dialog"

export function ApplicantCard({
  data,
  view,
  team,
  listingActions,
  profileDialog,
  applicant,
}: {
  data: DashboardData
  view: ListingView
  team: TeamActions
  listingActions: ListingActions
  profileDialog: ProfileDialogState
  applicant: Listing["applicants"][number]
}) {
  const { events, statuses, setStatuses } = data
  const { selected } = view
  const { addingTeamMemberApplicantId, findTeamMember, inviteApplicantToTeam } = team
  const {
    statusSaving,
    listingMutatingId,
    contactSharingId,
    setConfirmRevokeApplicantId,
    shareContactOnAccept,
    decide,
    shareCaptainContact,
    addAcceptedApplicantToEvent,
  } = listingActions
  const { setPhotoPreview } = profileDialog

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
      <div className="-ml-2 sm:col-span-2 sm:pl-[58px]">
        <UserSafetyButton
          target={{ userId: applicant.userId, name: applicant.name, context: "jelentkezes", listingId: selected.id }}
          // A letiltott függő jelentkezését a szerver elutasítja; itt is így mutatjuk.
          onBlocked={() => setStatuses((previous) => (previous[applicant.id] === "accepted" ? previous : { ...previous, [applicant.id]: "rejected" }))}
        />
      </div>
      </div>
      {status === "accepted" ? (
      <div className="mt-3 sm:pl-[58px]">
      <div className="overflow-hidden rounded-lg bg-card/70">
        <div className="p-3">
          <div className="flex flex-wrap items-center gap-2">
            {applicant.phone ? <a
              href={`tel:${applicant.phone.replace(/\s/g, "")}`}
              className="inline-flex min-w-0 items-center gap-2 text-sm text-foreground underline-offset-2 transition-colors hover:text-emerald-800 hover:underline dark:hover:text-success-ink"
            >
              <Phone className="h-4 w-4 shrink-0 text-emerald-700 dark:text-success-ink" aria-hidden="true" />
              <span className="truncate">{applicant.phone}</span>
            </a> : null}
            {applicant.email ? <a
              href={`mailto:${applicant.email}`}
              className="inline-flex min-w-0 items-center gap-2 text-sm text-foreground underline-offset-2 transition-colors hover:text-emerald-800 hover:underline dark:hover:text-success-ink"
            >
              <Mail className="h-4 w-4 shrink-0 text-emerald-700 dark:text-success-ink" aria-hidden="true" />
              <span className="truncate">{applicant.email}</span>
            </a> : null}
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
}
