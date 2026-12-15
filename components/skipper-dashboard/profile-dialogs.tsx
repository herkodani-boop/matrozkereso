"use client"

import Image from "next/image"
import { useAuth } from "@/components/auth-provider"
import { Phone, Mail, UserPlus } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import type { EventItem } from "@/components/skipper-dashboard/types"
import { calculateAge, experienceLevelLabel, resolveAvatarUrl, getTodayKey } from "@/components/skipper-dashboard/format-utils"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import type { TeamActions } from "@/components/skipper-dashboard/use-team-actions"
import type { ProfileDialogState } from "@/components/skipper-dashboard/use-profile-dialog"
import { UserSafetyButton } from "@/components/user-safety/user-safety-dialog"

export function ProfileDialogs({
  data,
  feedback,
  team,
  profileDialog,
  user,
}: {
  data: DashboardData
  feedback: ActionFeedback
  team: TeamActions
  profileDialog: ProfileDialogState
  user: ReturnType<typeof useAuth>["user"]
}) {
  const { formerMembers, events } = data
  const { actionError } = feedback
  const { addingTeamMemberApplicantId, findTeamMember, inviteApplicantToTeam } = team
  const { photoPreview, setPhotoPreview, profileTarget, setProfileTarget, profileDetails } = profileDialog

  return (
    <>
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
                      {!isCaptainProfile && profileTarget.userId !== user?.id ? (
                        <UserSafetyButton
                          className="-ml-2 self-start"
                          target={{ userId: profileTarget.userId, name, context: teamMember ? "csapat" : "jelentkezes" }}
                        />
                      ) : null}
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
    </>
  )
}
