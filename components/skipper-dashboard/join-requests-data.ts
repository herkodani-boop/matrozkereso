import { authorizedFetch } from "@/components/crew/crew-data"

// A meghívó linkről érkezett kérések a kapitánynak: a Hajóm oldal, a kezdőlap teendői és a csengő is ezt olvassa.

export type JoinRequest = {
  id: string
  userId: string
  name: string
  avatarUrl: string | null
  level: string | null
  // Korábban már tagja volt a csapatnak.
  formerMember: boolean
  createdAt: string
}

export type ApprovedMember = { id: string; userId: string; name: string; email: string; avatarUrl: string | null; phone: string | null }

export async function loadJoinRequests(boatId: string): Promise<{ requests: JoinRequest[]; approvedUserIds: string[] }> {
  const response = await authorizedFetch(`/api/boat-team/join-requests?boatId=${encodeURIComponent(boatId)}`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as { requests: JoinRequest[]; approvedUserIds: string[] }
}

export async function decideJoinRequests(boatId: string, requestIds: string[], decision: "approve" | "reject") {
  const response = await authorizedFetch("/api/boat-team/join-requests", { method: "POST", body: JSON.stringify({ boatId, requestIds, decision }) })
  const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; decidedIds?: string[]; members?: ApprovedMember[]; failed?: number }
  if (!response.ok || !result.ok) throw new Error(result.error || "A döntést nem sikerült elmenteni. Próbáld újra.")
  return { decidedIds: result.decidedIds ?? [], members: result.members ?? [], failed: result.failed ?? 0 }
}
