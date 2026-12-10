import { randomInt } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"

// A csapat meghívó linkje: hajónként egy élő link, 30 napig. Aki megnyitja, kérheti a felvételét, de csak a
// kapitány jóváhagyása után lesz csapattag. A kód kitalálhatatlan, ezért a birtoklása elég a meghívó megnézéséhez.

// Az egymással összetéveszthető jelek (0/O, 1/l/I) nélkül, hogy diktálni is lehessen.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"
const CODE_LENGTH = 12

export type InviteLinkState = { state: "live" | "none" | "disabled" | "expired"; link: { code: string; expiresAt: string } | null }

type LinkRow = { code: string; expires_at: string; disabled_at: string | null }

export function createInviteCode() {
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")
}

export function readInviteCode(value: unknown) {
  const code = typeof value === "string" ? value.trim() : ""
  return /^[A-Za-z0-9]{10,40}$/.test(code) ? code : null
}

export function toLinkState(row: LinkRow | null, now = Date.now()): InviteLinkState {
  if (!row) return { state: "none", link: null }
  if (row.disabled_at) return { state: "disabled", link: null }
  if (new Date(row.expires_at).getTime() <= now) return { state: "expired", link: null }
  return { state: "live", link: { code: row.code, expiresAt: row.expires_at } }
}

// A legutóbbi link állapota; ebből látszik az is, ha a kapitány maga kapcsolta ki.
export async function loadLinkState(adminClient: SupabaseClient, boatId: string): Promise<InviteLinkState> {
  const { data, error } = await adminClient
    .from("boat_invite_links")
    .select("code, expires_at, disabled_at")
    .eq("boat_id", boatId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return toLinkState(data as LinkRow | null)
}

export async function disableLinks(adminClient: SupabaseClient, boatId: string) {
  const { error } = await adminClient
    .from("boat_invite_links")
    .update({ disabled_at: new Date().toISOString() })
    .eq("boat_id", boatId)
    .is("disabled_at", null)
  if (error) throw error
}

// Új link; a korábbi ettől kezdve nem él.
export async function replaceLink(adminClient: SupabaseClient, boatId: string): Promise<InviteLinkState> {
  await disableLinks(adminClient, boatId)
  const { error } = await adminClient.from("boat_invite_links").insert({ boat_id: boatId, code: createInviteCode() })
  // 23505: egy párhuzamos kérés közben már létrehozta; azt adjuk vissza.
  if (error && error.code !== "23505") throw error
  return loadLinkState(adminClient, boatId)
}
