import type { SupabaseClient } from "@supabase/supabase-js"

// Ennyi levelet indíthat egy fiók 24 óra alatt (címzettenként számolva). Egy 30 fős csapat meghívása és
// egy-két üzenet belefér, de egyetlen fiók nem tudja elhasználni az oldal teljes napi keretét.
export const DAILY_EMAIL_LIMIT = 80

export const EMAIL_LIMIT_MESSAGE = "Ma már nem indíthatsz több levelet az oldalról. Próbáld újra holnap."

export type EmailKind = "team-invitation" | "event-message" | "application-update" | "event-urgent" | "captain-news" | "listing-change"

export function fitsDailyLimit(sentRecipients: number[], recipients: number) {
  return sentRecipients.reduce((sum, count) => sum + count, 0) + recipients <= DAILY_EMAIL_LIMIT
}

// Küldés előtt hívandó: lefoglalja a keretet, vagy false, ha már nem fér bele. Ha a napló nem érhető el
// (az email-log-migration.sql még nem futott le), nem akadályozza a küldést, csak jelzi a naplóban.
export async function claimEmailQuota(adminClient: SupabaseClient, userId: string, kind: EmailKind, recipients = 1) {
  const since = new Date(Date.now() - 86_400_000).toISOString()
  const { data, error } = await adminClient
    .from("email_log")
    .select("recipients")
    .eq("user_id", userId)
    .gte("created_at", since)

  if (error) {
    console.error("Levélkeret lekérdezési hiba:", error)
    return true
  }
  if (!fitsDailyLimit((data ?? []).map((row) => Number(row.recipients)), recipients)) return false

  const { error: insertError } = await adminClient.from("email_log").insert({ user_id: userId, kind, recipients })
  if (insertError) console.error("Levélkeret mentési hiba:", insertError)
  return true
}
