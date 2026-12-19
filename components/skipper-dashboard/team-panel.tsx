"use client"

import Image from "next/image"
import { useAuth } from "@/components/auth-provider"
import { Plus, X, Phone, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { TeamMember } from "@/components/skipper-dashboard/types"
import { JoinRequests } from "@/components/skipper-dashboard/join-requests"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"
import type { TeamActions } from "@/components/skipper-dashboard/use-team-actions"
import type { JoinRequestsState } from "@/components/skipper-dashboard/use-join-requests"
import type { ProfileDialogState } from "@/components/skipper-dashboard/use-profile-dialog"
import { Skeleton } from "@/components/ui/skeleton"

export function TeamPanel({
  data,
  feedback,
  team,
  requests,
  profileDialog,
  user,
}: {
  data: DashboardData
  feedback: ActionFeedback
  team: TeamActions
  requests: JoinRequestsState
  profileDialog: ProfileDialogState
  user: ReturnType<typeof useAuth>["user"]
}) {
  const {
    activeDashboardTab,
    teamMembers,
    setTeamMembers,
    setFormerMembers,
    teamLoading,
    teamError,
    setTeamError,
    teamLoadError,
    profile,
    boat,
    setListingsRefreshKey,
    activeCrewCount,
  } = data
  const { setActionNotice, setActionError } = feedback
  const {
    setIsInviteModalOpen,
    showFormerMembers,
    setShowFormerMembers,
    reactivatingMemberId,
    resendingEmail,
    visibleFormerMembers,
    resendInvitation,
    reactivateFormerMember,
    handleRemoveTeamMember,
  } = team
  const { joinRequests, setJoinRequests } = requests
  const { setProfileTarget } = profileDialog

  return (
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
          <div role="status" aria-busy="true" className="flex flex-col gap-4 px-5 py-5">
            <span className="sr-only">Betöltés…</span>
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3.5 w-3/5" />
                </div>
              </div>
            ))}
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
  )
}
