// A hirdetés bejelentésének okai. A bejelentő ablak, a szerver, az admin felület és az üzemeltető levele is ezt használja.

export const REPORT_TYPES = [
  { value: "boat_report", label: "Hajó jelentése" },
  { value: "user_report", label: "Felhasználó jelentése" },
  { value: "tragar", label: "Trágár vagy sértő tartalom" },
  { value: "spam", label: "Spam vagy reklám" },
  { value: "csalas", label: "Csalás vagy megtévesztő hirdetés" },
  { value: "valotlan", label: "Valótlan információ" },
  { value: "egyeb", label: "Egyéb" },
] as const

export type ReportType = (typeof REPORT_TYPES)[number]["value"]

export const MAX_REPORT_DETAILS = 1000

// Az admin oldal Bejelentések listája; a levelek ide visznek.
export const ADMIN_REPORTS_PATH = "/admin?terulet=bejelentesek"

export function readReportType(value: unknown): ReportType | null {
  return REPORT_TYPES.find((type) => type.value === value)?.value ?? null
}

export function reportTypeLabel(value: unknown) {
  if (typeof value !== "string") return "Egyéb"
  return REPORT_TYPES.find((type) => type.value === value)?.label ?? value
}
