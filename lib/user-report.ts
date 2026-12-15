// Felhasználó bejelentésének okai és helyei. A bejelentő ablak, a szerver és az admin felület is ezt használja.

export const USER_REPORT_REASONS = [
  { value: "zaklatas", label: "Zaklatás vagy sértő viselkedés" },
  { value: "serto", label: "Trágár vagy sértő profil" },
  { value: "hamis", label: "Hamis profil vagy megtévesztés" },
  { value: "spam", label: "Spam vagy reklám" },
  { value: "csalas", label: "Csalás vagy pénzkérés" },
  { value: "egyeb", label: "Egyéb" },
] as const

export type UserReportReason = (typeof USER_REPORT_REASONS)[number]["value"]

export const USER_REPORT_CONTEXTS = [
  { value: "jelentkezes", label: "Jelentkezésből" },
  { value: "csapat", label: "Csapatból" },
  { value: "hirdetes", label: "Hirdetésből" },
] as const

export type UserReportContext = (typeof USER_REPORT_CONTEXTS)[number]["value"]

export const MAX_USER_REPORT_DETAILS = 1000

// Az elbírált bejelentést ennyi ideig őrizzük (adatkezelési tájékoztató: elbírálás után egy év).
export const USER_REPORT_RETENTION_DAYS = 365

export function readUserReportReason(value: unknown): UserReportReason | null {
  return USER_REPORT_REASONS.find((reason) => reason.value === value)?.value ?? null
}

export function readUserReportContext(value: unknown): UserReportContext | null {
  return USER_REPORT_CONTEXTS.find((context) => context.value === value)?.value ?? null
}

export function userReportReasonLabel(value: unknown) {
  return USER_REPORT_REASONS.find((reason) => reason.value === value)?.label ?? "Egyéb"
}

export function userReportContextLabel(value: unknown) {
  return USER_REPORT_CONTEXTS.find((context) => context.value === value)?.label ?? ""
}

// Az admin oldal felhasználó-bejelentés listájának egy sora.
export type UserReportView = {
  id: string
  reason: string
  reasonLabel: string
  contextLabel: string
  details: string | null
  status: "pending" | "valid" | "invalid"
  createdAt: string
  reviewedAt: string | null
  reporter: { id: string; name: string; email: string | null }
  reported: { id: string; name: string; email: string | null; banned: boolean; reportCount: number }
  listing: { id: string; title: string } | null
  blockedByReporter: boolean
}
