import { daysBetween } from "@/lib/event-format"
import type { Applicant, EventItem, Listing, TeamMember, UserRow } from "./types"

export function getEventTypeBadgeClass(type: EventItem["type"]) {
  switch (type) {
    case "Verseny":
      return "border-0 bg-brand text-white shadow-sm"
    case "Edzés":
      return "border-0 bg-emerald-500 text-white shadow-sm dark:bg-emerald-700"
    case "Egyéb":
      return "border-0 bg-amber-500 text-white shadow-sm dark:bg-amber-700"
    default:
      return "border-0 bg-slate-500 text-white shadow-sm"
  }
}

export function calculateAge(birthdate: string) {
  const birth = new Date(birthdate)
  if (Number.isNaN(birth.getTime())) return undefined
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const monthDiff = today.getMonth() - birth.getMonth()
  const dayDiff = today.getDate() - birth.getDate()
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    age -= 1
  }
  return age
}

export function experienceLevelLabel(level?: string | null): Applicant["level"] {
  switch (level) {
    case "kezdo":
      return "Kezdő"
    case "halado":
      return "Haladó"
    case "profi":
      return "Profi / Versenyző"
    default:
      return "Kezdő"
  }
}

export function normalizeMatchText(value: string | null | undefined) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
}

export function isMatchingListingToEvent(listing: Listing | undefined, event: EventItem | undefined) {
  if (!listing || !event) {
    return false
  }

  if (listing.eventId) {
    return listing.eventId === event.id
  }

  const titleMatches = normalizeMatchText(listing.event) === normalizeMatchText(event.title)
  const locationMatches = normalizeMatchText(listing.location) === normalizeMatchText(event.location)
  const dateMatches =
    !listing.date || !event.date || normalizeMatchText(listing.date) === normalizeMatchText(event.date)

  return titleMatches && locationMatches && dateMatches
}

export function resolveAvatarUrl(userData: UserRow | null | undefined): string {
  const directAvatar =
    userData?.avatar_url ??
    userData?.avatar ??
    userData?.profile_image ??
    userData?.profile_image_url ??
    userData?.image_url

  if (typeof directAvatar === "string" && directAvatar.trim()) {
    return directAvatar
  }

  return "/placeholder.svg"
}

export const crewTypeOptions = [
  { value: "verprofi", label: "Profi versenyzés" },
  { value: "amator", label: "Amatőr versenyzés / Tanulás" },
  { value: "tura", label: "Túra / Hobbi vitorlázás" },
]

export function resolveCrewTypeLabel(value?: string | null) {
  if (!value) return "Nincs megadva"
  return crewTypeOptions.find((option) => option.value === value)?.label ?? value
}

export function formatEventDate(dateValue: string | null | undefined) {
  if (!dateValue) return "—"

  const parsed = new Date(`${dateValue}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return dateValue

  return `${parsed.getFullYear()}. ${String(parsed.getMonth() + 1).padStart(2, "0")}. ${String(parsed.getDate()).padStart(2, "0")}.`
}

// Ennyi napon belüli esemény változásáról a csapat azonnal levelet kap (lib/team-digest.ts).
const URGENT_DAYS = 3

export function getTodayKey() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
}

export function isSoon(dateKey: string) {
  const days = dateKey ? daysBetween(getTodayKey(), dateKey) : Infinity
  return days >= 0 && days <= URGENT_DAYS
}

export function getEventRelativeLabel(event: EventItem, todayKey: string) {
  const endKey = event.endDate || event.startDate
  if (!event.startDate || endKey < todayKey) return null
  if (event.startDate <= todayKey) return event.oneDay || event.startDate === endKey ? "Ma" : "Folyamatban"
  const dayMs = 24 * 60 * 60 * 1000
  const diff = Math.round(
    (new Date(`${event.startDate}T00:00:00`).getTime() - new Date(`${todayKey}T00:00:00`).getTime()) / dayMs,
  )
  if (diff === 1) return "Holnap"
  return diff <= 30 ? `${diff} nap múlva` : null
}

export function buildEventRoster(event: EventItem, teamMembers: TeamMember[], captainId?: string) {
  const statusOrder = { confirmed: 0, pending: 1, unset: 2, declined: 3 }
  const roster = [
    ...teamMembers
      .filter((member) => member.userId)
      .map((member) => ({
        id: member.userId,
        name: member.name,
        avatar: member.avatar,
        participant: event.participants.find((item) => item.userId === member.userId),
        source: "team" as "team" | "listing" | "captain",
      })),
    ...event.participants
      .filter((participant) => !teamMembers.some((member) => member.userId === participant.userId))
      .map((participant) => ({
        id: participant.userId,
        name: participant.name,
        avatar: participant.avatar,
        participant: participant as EventItem["participants"][number] | undefined,
        source: (participant.source ?? "listing") as "team" | "listing" | "captain",
      })),
  ]

  const rank = (person: (typeof roster)[number]) =>
    person.id === captainId ? -1 : statusOrder[person.participant?.status ?? "unset"]

  return roster.sort((first, second) => rank(first) - rank(second))
}
