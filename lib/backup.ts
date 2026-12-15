import { gzipSync } from "node:zlib"
import type { SupabaseClient } from "@supabase/supabase-js"
import { selectAll } from "@/lib/team-mail-data"

// Napi mentés a projekt zárt tárolójába (Supabase → Storage → mentesek). Az ingyenes csomagban nincs automatikus
// mentés; ez a véletlen törlés és a hibás módosítás ellen véd, a teljes projekt elvesztése ellen nem. Visszaállítás:
// scripts/restore-backup.mjs. A feltöltött képeket és a jelszavakat nem tartalmazza.

const BUCKET = "mentesek"
const KEEP_DAYS = 14

// Tábla és a rendezéshez használt egyedi oszlop. Új, felhasználói adatot tároló táblát ide is fel kell venni.
const TABLES: Record<string, string> = {
  users: "id",
  boats: "id",
  ads: "id",
  applications: "id",
  boat_events: "id",
  boat_event_attendees: "id",
  event_withdrawals: "id",
  boat_team_members: "id",
  boat_team_invitations: "id",
  boat_invite_links: "id",
  boat_join_requests: "id",
  crew_notices: "id",
  email_preferences: "user_id",
  ad_reports: "id",
  admin_users: "user_id",
  test_feedback: "id",
  support_tickets: "id",
  moderation_checks: "id",
  listing_alerts: "id",
  user_reports: "id",
  user_blocks: "id",
}

async function loadAccounts(adminClient: SupabaseClient) {
  const accounts: { id: string; email: string | undefined; created_at: string; email_confirmed_at: string | undefined }[] = []
  for (let page = 1; ; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    accounts.push(...data.users.map(({ id, email, created_at, email_confirmed_at }) => ({ id, email, created_at, email_confirmed_at })))
    if (data.users.length < 1000) return accounts
  }
}

// Visszaadja a mentett sorok számát.
export async function saveBackup(adminClient: SupabaseClient, todayKey: string): Promise<number> {
  const { error: bucketError } = await adminClient.storage.createBucket(BUCKET, { public: false })
  if (bucketError && !/already exists/i.test(bucketError.message)) throw bucketError

  const tables: Record<string, unknown[]> = {}
  for (const [table, key] of Object.entries(TABLES)) {
    tables[table] = await selectAll<unknown>((from, to) => adminClient.from(table).select("*").order(key).range(from, to))
  }
  const accounts = await loadAccounts(adminClient)
  const file = gzipSync(JSON.stringify({ createdAt: new Date().toISOString(), accounts, tables }))
  const storage = adminClient.storage.from(BUCKET)
  const { error: uploadError } = await storage.upload(`${todayKey}.json.gz`, file, { contentType: "application/gzip", upsert: true })
  if (uploadError) throw uploadError

  const { data: files, error: listError } = await storage.list("", { limit: 1000, sortBy: { column: "name", order: "desc" } })
  if (listError) throw listError
  const old = files.filter((item) => item.name.endsWith(".json.gz")).slice(KEEP_DAYS).map((item) => item.name)
  if (old.length > 0) {
    const { error: removeError } = await storage.remove(old)
    if (removeError) throw removeError
  }
  return Object.values(tables).reduce((sum, rows) => sum + rows.length, 0)
}
