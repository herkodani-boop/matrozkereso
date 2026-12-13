import { supabase } from "@/lib/supabase"
import type { TeamMember, UserRow, TeamMemberRow, Setter } from "@/components/skipper-dashboard/types"

export async function loadTeamMembers(
  boatId: string,
  {
    setTeamLoading,
    setTeamError,
    setTeamLoadError,
    setTeamMembers,
    setFormerMembers,
  }: {
    setTeamLoading: Setter<boolean>
    setTeamError: Setter<string | null>
    setTeamLoadError: Setter<string | null>
    setTeamMembers: Setter<TeamMember[]>
    setFormerMembers: Setter<TeamMember[]>
  },
) {
  setTeamLoading(true)
  setTeamError(null)
  setTeamLoadError(null)

  const { data, error } = await supabase
    .from("boat_team_members")
    .select("*")
    .eq("boat_id", boatId)
    .in("status", ["active", "invited"])
    .order("invited_at", { ascending: false })

  if (error) {
    console.error("Csapat tagok lekérdezési hiba:", error)
    setTeamMembers([])
    setTeamLoadError("A csapattagok betöltése nem sikerült. Próbáld újra később.")
    setTeamLoading(false)
    return
  }

  const memberRows = data ?? []
  const userIds = Array.from(new Set(memberRows.map((member: TeamMemberRow) => member.user_id).filter(Boolean)))
  const profilesByUserId = new Map<string, UserRow>()

  if (userIds.length > 0) {
    const { data: profilesData } = await supabase
      .from("users")
      .select("id, full_name, avatar_url, phone")
      .in("id", userIds)

    ;(profilesData ?? []).forEach((profile: UserRow) => {
      profilesByUserId.set(profile.id, profile)
    })
  }

  const mapped = memberRows.map((member: TeamMemberRow) => {
    const profile = member.user_id ? profilesByUserId.get(member.user_id) : null
    const resolvedName = member.display_name || profile?.full_name || member.email?.split("@")[0] || "Csapattag"
    const resolvedStatus: TeamMember["status"] = member.status === "active" ? "active" : "invited"
    const resolvedRole = member.status === "active" ? "Csapattag" : member.role === "Új tag" ? "Meghívott" : member.role || "Meghívott"

    return {
      id: String(member.id),
      userId: member.user_id ? String(member.user_id) : "",
      name: resolvedName,
      email: member.email || "",
      role: resolvedRole,
      avatar: profile?.avatar_url || "/placeholder.svg",
      phone: profile?.phone || null,
      status: resolvedStatus,
    }
  })

  setTeamMembers(mapped)

  const { data: removedRows } = await supabase
    .from("boat_team_members")
    .select("*")
    .eq("boat_id", boatId)
    .eq("status", "removed")
    .not("user_id", "is", null)
    .order("invited_at", { ascending: false })

  const currentEmails = new Set(mapped.map((member: TeamMember) => member.email.toLowerCase()))
  const removedUserIds = Array.from(new Set((removedRows ?? []).map((row: TeamMemberRow) => row.user_id).filter(Boolean)))
  const removedProfiles = new Map<string, UserRow>()
  if (removedUserIds.length > 0) {
    const { data: removedProfileRows } = await supabase
      .from("users")
      .select("id, full_name, avatar_url, phone")
      .in("id", removedUserIds)
    ;(removedProfileRows ?? []).forEach((profile: UserRow) => removedProfiles.set(profile.id, profile))
  }

  const seenEmails = new Set<string>()
  const former: TeamMember[] = []
  ;(removedRows ?? []).forEach((row: TeamMemberRow) => {
    const email = String(row.email || "").toLowerCase()
    if (!email || currentEmails.has(email) || seenEmails.has(email)) return
    seenEmails.add(email)
    const profile = row.user_id ? removedProfiles.get(row.user_id) : null
    former.push({
      id: String(row.id),
      userId: String(row.user_id),
      name: row.display_name || profile?.full_name || email.split("@")[0] || "Csapattag",
      email: row.email || "",
      role: "Korábbi tag",
      avatar: profile?.avatar_url || "/placeholder.svg",
      phone: profile?.phone || null,
      status: "invited",
    })
  })
  setFormerMembers(former)
  setTeamLoading(false)
}
