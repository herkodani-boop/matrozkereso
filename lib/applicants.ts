import type { SupabaseClient } from "@supabase/supabase-js"
import { calculateAge } from "@/components/skipper-dashboard/format-utils"
import { selectByIds } from "@/lib/team-mail-data"

// Amit a kapitány egy jelentkezőről megkap. Az elérhetőség csak elfogadott jelentkezésnél megy ki a szerverről, a
// születési dátum pedig soha: helyette az életkor.

export type ApplicantStatus = "pending" | "accepted" | "rejected"

export type ApplicantRecord = {
  id: string
  userId: string
  status: ApplicantStatus
  message: string | null
  contactShared: boolean
  name: string | null
  age: number | null
  level: string | null
  avatarUrl: string | null
  phone: string | null
  email: string | null
}

export type ApplicationRow = { id: string; user_id: string; status: string | null; message: string | null; captain_contact_shared_at: string | null }
export type ApplicantProfileRow = { id: string; full_name: string | null; email: string | null; phone: string | null; level: string | null; birthdate: string | null; avatar_url: string | null }

const clean = (value: string | null | undefined) => value?.trim() || null

export function toApplicantRecord(application: ApplicationRow, profile: ApplicantProfileRow | undefined): ApplicantRecord {
  const status: ApplicantStatus = application.status === "accepted" || application.status === "rejected" ? application.status : "pending"
  const accepted = status === "accepted"
  return {
    id: String(application.id),
    userId: String(application.user_id),
    status,
    message: clean(application.message),
    contactShared: Boolean(application.captain_contact_shared_at),
    name: clean(profile?.full_name),
    age: profile?.birthdate ? calculateAge(profile.birthdate) ?? null : null,
    level: profile?.level ?? null,
    avatarUrl: clean(profile?.avatar_url),
    phone: accepted ? clean(profile?.phone) : null,
    email: accepted ? clean(profile?.email) : null,
  }
}

// Service role klienssel hívandó, miután kiderült, hogy a hirdetés a hívóé.
export async function loadApplicantRecords(adminClient: SupabaseClient, listingId: string): Promise<ApplicantRecord[]> {
  const { data, error } = await adminClient
    .from("applications")
    .select("id, user_id, status, message, captain_contact_shared_at")
    .eq("ad_id", listingId)
    .order("created_at", { ascending: false })
  if (error) throw error
  const applications = (data ?? []) as ApplicationRow[]
  const profiles = await selectByIds<ApplicantProfileRow>(applications.map((row) => String(row.user_id)), (chunk, from, to) =>
    adminClient.from("users").select("id, full_name, email, phone, level, birthdate, avatar_url").in("id", chunk).order("id").range(from, to))
  const byId = new Map(profiles.map((profile) => [String(profile.id), profile]))
  return applications.map((application) => toApplicantRecord(application, byId.get(String(application.user_id))))
}
