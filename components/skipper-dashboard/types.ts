import type { Dispatch, SetStateAction } from "react"
import type { Level } from "@/lib/mock-data"

export type ApplicantStatus = "pending" | "accepted" | "rejected"

export type Applicant = {
  id: string
  userId: string
  name: string
  age?: number
  level: "Kezdő" | "Haladó" | "Profi / Versenyző"
  // Csak elfogadott jelentkezésnél; addig a szerver sem adja ki.
  phone: string | null
  email: string | null
  avatar: string
  applicationMessage: string | null
  contactShared: boolean
}

export type Listing = {
  id: string
  eventId: string | null
  commitment: "egy-verseny" | "szezon"
  event: string
  location: string
  date: string
  startDate: string | null
  endDate: string | null
  // Poszt-kulcs (lib/crew-roles) vagy a kapitány által beírt egyedi poszt.
  roles: string[]
  crewNeeded: number | null
  level: Level
  note: string
  // null: korlátlan
  maxApplicants: number | null
  isActive: boolean
  // Az eseményét törölték.
  isCancelled: boolean
  // Lezárt, elmaradt vagy lejárt.
  isHistorical: boolean
  applicants: Applicant[]
}

export type UserProfile = {
  full_name: string
  role: string
  avatar_url: string | null
}

export type Boat = {
  id: string
  name: string
  type: string
  harbor: string
  max_crew_size: number
  team_type: string
  image_url: string | null
  original_image_url?: string | null
  user_id: string
}

export const PRIMARY_BOAT = {
  name: "Sirocco",
  type: "X-35 — Versenycirkáló",
  harbor: "Balatonfüred",
  image: "/boats/sirocco.png",
}

export type EventItem = {
  id: string
  title: string
  date: string
  location: string
  type: "Verseny" | "Edzés" | "Egyéb"
  details: string
  startDate: string
  endDate: string
  meetingTime: string | null
  oneDay: boolean
  participants: {
    userId: string
    name: string
    avatar: string
    status: "confirmed" | "pending" | "declined" | "unset"
    source?: "team" | "listing" | "captain"
  }[]
}

export type TeamMember = {
  id: string
  userId: string
  name: string
  email: string
  role: string
  avatar: string
  phone?: string | null
  status: "active" | "invited"
}

// Az adatbázisból olvasott sorok; csak a felületen használt mezők.
export type UserRow = {
  id: string
  full_name?: string | null
  email?: string | null
  phone?: string | null
  level?: string | null
  birthdate?: string | null
  birth_date?: string | null
  date_of_birth?: string | null
  bio?: string | null
  about?: string | null
  description?: string | null
  avatar_url?: string | null
  avatar?: string | null
  profile_image?: string | null
  profile_image_url?: string | null
  image_url?: string | null
}

export type TeamMemberRow = {
  id: string | number
  user_id: string | null
  email: string | null
  display_name?: string | null
  role: string | null
  status: string
}

export type BoatEventRow = {
  id: string
  title: string
  location: string
  type: string | null
  start_date: string | null
  end_date: string | null
  is_one_day: boolean | null
  meeting_time: string | null
  notes: string | null
}

export type AttendeeRow = {
  event_id: string
  user_id: string | null
  status: string | null
}

export type DashboardTab = "team" | "events" | "listings"

export type Setter<T> = Dispatch<SetStateAction<T>>
