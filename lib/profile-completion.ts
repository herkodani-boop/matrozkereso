import { birthdateError } from "@/lib/age"
import { isValidPhoneNumber, PHONE_ERROR } from "@/lib/phone"
import { findProfanity, PROFANITY_ERROR } from "@/lib/profanity"

// A Google- vagy Facebook-belépés után bekért adatok. Ugyanazok, mint az e-mail-címes regisztrációnál; a böngésző
// és a szerver is ezzel ellenőriz, hogy a kötelező adatok és az ÁSZF elfogadása ne maradhasson ki.
export const LEVELS = ["kezdo", "halado", "profi"] as const
export type Level = (typeof LEVELS)[number]

export const LEVEL_LABELS: Record<Level, string> = { kezdo: "Kezdő", halado: "Haladó", profi: "Profi - Versenyző" }

export const TERMS_ERROR = "A regisztrációhoz el kell fogadnod az ÁSZF-et."

const MAX_NAME_LENGTH = 120

export type CompletionInput = {
  fullName: string
  phone: string
  birthdate: string
  level: Level | null
  skipper: boolean
  terms: boolean
}

export type CompletionErrors = Partial<Record<"fullName" | "phone" | "birthdate" | "level" | "terms", string>>

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

export function readCompletionInput(body: Record<string, unknown>): CompletionInput {
  const level = text(body.level)
  return {
    fullName: text(body.fullName).slice(0, MAX_NAME_LENGTH),
    phone: text(body.phone),
    birthdate: text(body.birthdate),
    level: (LEVELS as readonly string[]).includes(level) ? (level as Level) : null,
    skipper: body.skipper === true,
    terms: body.terms === true,
  }
}

export function validateCompletion(input: CompletionInput): CompletionErrors {
  const errors: CompletionErrors = {}
  if (!input.fullName) errors.fullName = "A teljes név megadása kötelező."
  else if (findProfanity(input.fullName)) errors.fullName = PROFANITY_ERROR
  if (!input.phone) errors.phone = "A telefonszám megadása kötelező."
  else if (!isValidPhoneNumber(input.phone)) errors.phone = PHONE_ERROR
  const birthdateProblem = birthdateError(input.birthdate)
  if (birthdateProblem) errors.birthdate = birthdateProblem
  // A kapitánytól az e-mail-címes regisztráció sem kéri; a kezdőlapja később kérdez rá.
  if (!input.skipper && !input.level) errors.level = "Válaszd ki a tapasztalati szintedet."
  if (!input.terms) errors.terms = TERMS_ERROR
  return errors
}
