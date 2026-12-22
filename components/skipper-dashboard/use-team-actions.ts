"use client"

import { useState } from "react"
import { supabase } from "@/lib/supabase"
import { authorizedFetch } from "@/components/crew/crew-data"
import type { Listing, TeamMember } from "@/components/skipper-dashboard/types"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ActionFeedback } from "@/components/skipper-dashboard/use-action-feedback"

export function useTeamActions(data: DashboardData, feedback: ActionFeedback, selected: Listing) {
  const {
    teamMembers,
    setTeamMembers,
    formerMembers,
    setFormerMembers,
    setTeamError,
    boat,
    setListingsRefreshKey,
  } = data
  const { setActionNotice, setActionError } = feedback

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false)
  const [showFormerMembers, setShowFormerMembers] = useState(false)
  const [reactivatingMemberId, setReactivatingMemberId] = useState<string | null>(null)
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState<string | null>(null)
  const [removingTeamMemberId, setRemovingTeamMemberId] = useState<string | null>(null)
  const [addingTeamMemberApplicantId, setAddingTeamMemberApplicantId] = useState<string | null>(null)
  const [resendingEmail, setResendingEmail] = useState<string | null>(null)
  const currentMemberEmails = new Set(teamMembers.map((member) => member.email.toLowerCase()))
  const visibleFormerMembers = formerMembers.filter((member) => !currentMemberEmails.has(member.email.toLowerCase()))

  async function resendInvitation(member: TeamMember) {
    if (!boat?.id || resendingEmail) return
    setResendingEmail(member.email)
    setTeamError(null)
    setActionNotice(null)
    try {
      const response = await authorizedFetch("/api/boat-team/invite", {
        method: "POST",
        body: JSON.stringify({ boatId: boat.id, email: member.email, invitedName: member.name }),
      })
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!response.ok || !payload.ok) throw new Error(payload.error || "A meghívót nem sikerült elküldeni. Próbáld újra.")
      setActionNotice(`Újraküldtük a meghívót: ${member.email}.`)
    } catch (error) {
      console.error("Meghívó újraküldési hiba:", error)
      setTeamError(error instanceof Error ? error.message : "A meghívót nem sikerült elküldeni. Próbáld újra.")
    } finally {
      setResendingEmail(null)
    }
  }

  // Az elküldött meghívó azonnal látszik a csapatlistában, a "Meghívott" sorok között.
  function showInvitedMember(person: { userId: string; name: string; email: string; avatar: string }) {
    const email = person.email.toLowerCase()
    setFormerMembers((prev) => prev.filter((item) => item.email.toLowerCase() !== email && (!person.userId || item.userId !== person.userId)))
    setTeamMembers((prev) => [
      { id: `pending-${email}`, ...person, role: "Meghívott", status: "invited" },
      ...prev.filter((item) => item.email.toLowerCase() !== email),
    ])
  }

  async function reactivateFormerMember(memberId: string) {
    const former = formerMembers.find((item) => item.id === memberId)
    if (!former || reactivatingMemberId) return

    setReactivatingMemberId(memberId)
    setTeamError(null)
    setActionNotice(null)

    try {
      const response = await authorizedFetch("/api/boat-team/reactivate", {
        method: "POST",
        body: JSON.stringify({ memberId }),
      })
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; alreadyMember?: boolean; email?: string; error?: string }
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "A meghívót nem sikerült elküldeni.")
      }

      if (payload.alreadyMember) {
        setActionNotice(`${former.name} már csapattag.`)
        setListingsRefreshKey((key) => key + 1)
        return
      }
      showInvitedMember({ userId: former.userId, name: former.name, email: payload.email ?? former.email, avatar: former.avatar })
      setActionNotice(`Meghívót küldtünk: ${former.name}. Akkor kerül vissza a csapatba, ha elfogadja.`)
    } catch (error) {
      console.error("Korábbi csapattag meghívási hiba:", error)
      setTeamError(error instanceof Error ? error.message : "A meghívót nem sikerült elküldeni.")
    } finally {
      setReactivatingMemberId(null)
    }
  }

  function handleRemoveTeamMember(id: string) {
    setConfirmRemoveMemberId(id)
  }

  async function confirmRemoveTeamMember() {
    const memberId = confirmRemoveMemberId
    if (!memberId || !boat?.id || removingTeamMemberId) return

    setRemovingTeamMemberId(memberId)
    setTeamError(null)

    try {
      const member = teamMembers.find((item) => item.id === memberId)
      if (!member) {
        setConfirmRemoveMemberId(null)
        return
      }

      const memberEmail = member.email?.trim().toLowerCase()
      if (!memberEmail) {
        setConfirmRemoveMemberId(null)
        setTeamError("A csapattag eltávolítása nem sikerült.")
        return
      }

      const { data: memberRows, error: lookupError } = await supabase
        .from("boat_team_members")
        .select("id")
        .eq("boat_id", boat.id)
        .eq("email", memberEmail)
        .in("status", ["invited", "active"])
        .limit(20)

      if (lookupError) {
        console.error("Csapattag keresési hiba:", lookupError)
        setTeamError("A csapattag eltávolítása nem sikerült.")
        setConfirmRemoveMemberId(null)
        return
      }

      const matchedMemberId = memberRows?.[0]?.id ?? memberId

      const { error } = await supabase
        .from("boat_team_members")
        .update({ status: "removed" })
        .eq("id", matchedMemberId)
        .eq("boat_id", boat.id)
        .in("status", ["invited", "active"])

      if (error) {
        console.error("Csapattag törlési hiba:", error)
        setTeamError("A csapattag eltávolítása nem sikerült.")
        setConfirmRemoveMemberId(null)
        return
      }

      const { error: invitationCancelError } = await supabase
        .from("boat_team_invitations")
        .update({ status: "cancelled" })
        .eq("boat_id", boat.id)
        .eq("invitee_email", memberEmail)
        .in("status", ["pending"])

      setTeamMembers((prev) => prev.filter((item) => item.email.toLowerCase() !== memberEmail && item.id !== memberId))
      if (member.status === "active" && member.userId) {
        setFormerMembers((prev) => [
          { ...member, role: "Korábbi tag", status: "invited" },
          ...prev.filter((item) => item.email.toLowerCase() !== memberEmail),
        ])
      }
      setConfirmRemoveMemberId(null)

      if (invitationCancelError) {
        console.error("Csapatmeghívás visszavonási hiba:", invitationCancelError)
        setTeamError("A tag eltávolítva, de a függő meghívót nem sikerült lezárni. Frissítsd a listát, és ellenőrizd az állapotát.")
        setListingsRefreshKey((key) => key + 1)
      }
    } catch (error) {
      console.error("Csapattag eltávolítási hiba:", error)
      setTeamError("A csapattag eltávolítása nem sikerült. Ellenőrizd a kapcsolatot, majd próbáld újra.")
      setConfirmRemoveMemberId(null)
    } finally {
      setRemovingTeamMemberId(null)
    }
  }

  // A meghívottnál a user_id csak az elfogadáskor kerül a sorba, ezért e-mail-cím szerint is keresünk.
  function findTeamMember(userId: string, email: string | null) {
    const normalized = email?.trim().toLowerCase() ?? ""
    return teamMembers.find(
      (member) => (userId && member.userId === userId) || (normalized && member.email.toLowerCase() === normalized),
    )
  }

  async function inviteApplicantToTeam(
    applicantId: string,
    override?: { userId: string; name: string; email: string; avatar: string },
  ) {
    const applicant = override ?? selected.applicants.find((item) => item.id === applicantId)
    if (!applicant) return

    setAddingTeamMemberApplicantId(applicantId)
    setActionError(null)
    setActionNotice(null)

    try {
      const response = await authorizedFetch("/api/boat-team/add-applicant", {
        method: "POST",
        body: JSON.stringify({ applicationId: applicantId }),
      })
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; alreadyMember?: boolean; email?: string; error?: string }
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "A meghívót nem sikerült elküldeni.")
      }

      if (payload.alreadyMember) {
        setActionNotice(`${applicant.name} már csapattag.`)
        setListingsRefreshKey((key) => key + 1)
        return
      }
      showInvitedMember({
        userId: applicant.userId,
        name: applicant.name,
        email: payload.email ?? applicant.email ?? "",
        avatar: applicant.avatar || "/placeholder.svg",
      })
      setActionNotice(`Meghívót küldtünk: ${applicant.name}. Akkor lesz csapattag, ha elfogadja.`)
    } catch (error) {
      console.error("Jelentkező csapatba hívási hiba:", error)
      setActionError(error instanceof Error ? error.message : "A meghívót nem sikerült elküldeni.")
    } finally {
      setAddingTeamMemberApplicantId(null)
    }
  }

  return {
    isInviteModalOpen,
    setIsInviteModalOpen,
    showFormerMembers,
    setShowFormerMembers,
    reactivatingMemberId,
    setReactivatingMemberId,
    confirmRemoveMemberId,
    setConfirmRemoveMemberId,
    removingTeamMemberId,
    setRemovingTeamMemberId,
    addingTeamMemberApplicantId,
    setAddingTeamMemberApplicantId,
    resendingEmail,
    setResendingEmail,
    currentMemberEmails,
    visibleFormerMembers,
    resendInvitation,
    showInvitedMember,
    reactivateFormerMember,
    handleRemoveTeamMember,
    confirmRemoveTeamMember,
    findTeamMember,
    inviteApplicantToTeam,
  }
}

export type TeamActions = ReturnType<typeof useTeamActions>
