import type { SupabaseClient } from "@supabase/supabase-js"

// Felhasználó letiltása. Kölcsönösen hat: az adatbázis (ads_hide_blocked szabály és prevent_blocked_application
// trigger) gondoskodik róla, hogy egymás hirdetéseit ne lássák, és ne jelentkezhessenek rájuk. Itt csak a már
// függő jelentkezéseket rendezzük el, csendben, levél nélkül.

export type BlockedPerson = { id: string; name: string; avatarUrl: string | null; blockedAt: string }

async function adIdsOf(adminClient: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await adminClient.from("ads").select("id").eq("user_id", userId)
  if (error) throw error
  return (data ?? []).map((row) => String(row.id))
}

export async function blockUser(adminClient: SupabaseClient, blockerId: string, blockedId: string): Promise<void> {
  const { error } = await adminClient
    .from("user_blocks")
    .upsert({ blocker_id: blockerId, blocked_id: blockedId }, { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true })
  if (error) throw error

  const [blockerAds, blockedAds] = await Promise.all([adIdsOf(adminClient, blockerId), adIdsOf(adminClient, blockedId)])
  // A letiltott függő jelentkezése a letiltó hirdetésére: elutasítva (a kapitány listájában „Elutasítva” lesz).
  if (blockerAds.length > 0) {
    const { error: rejectError } = await adminClient
      .from("applications")
      .update({ status: "rejected" })
      .eq("user_id", blockedId)
      .eq("status", "pending")
      .in("ad_id", blockerAds)
    if (rejectError) throw rejectError
  }
  // A letiltó saját függő jelentkezése a letiltott hirdetésére: visszavonva.
  if (blockedAds.length > 0) {
    const { error: withdrawError } = await adminClient
      .from("applications")
      .delete()
      .eq("user_id", blockerId)
      .eq("status", "pending")
      .in("ad_id", blockedAds)
    if (withdrawError) throw withdrawError
  }
}

export async function unblockUser(adminClient: SupabaseClient, blockerId: string, blockedId: string): Promise<void> {
  const { error } = await adminClient.from("user_blocks").delete().eq("blocker_id", blockerId).eq("blocked_id", blockedId)
  if (error) throw error
}

export async function listBlocked(adminClient: SupabaseClient, blockerId: string): Promise<BlockedPerson[]> {
  const { data, error } = await adminClient
    .from("user_blocks")
    .select("blocked_id, created_at")
    .eq("blocker_id", blockerId)
    .order("created_at", { ascending: false })
  if (error) throw error
  const rows = (data ?? []) as { blocked_id: string; created_at: string }[]
  if (rows.length === 0) return []
  const { data: people, error: peopleError } = await adminClient
    .from("users")
    .select("id, full_name, avatar_url")
    .in("id", rows.map((row) => row.blocked_id))
  if (peopleError) throw peopleError
  const byId = new Map(((people ?? []) as { id: string; full_name: string | null; avatar_url: string | null }[]).map((person) => [person.id, person]))
  return rows.map((row) => {
    const person = byId.get(row.blocked_id)
    return { id: row.blocked_id, name: person?.full_name?.trim() || "Törölt felhasználó", avatarUrl: person?.avatar_url ?? null, blockedAt: row.created_at }
  })
}
