import { CREW_ROLES, isCrewRoleKey, normalizeCrewRoles } from "@/lib/crew-roles"
import { listingLevelsFor } from "@/lib/open-listings"
import { LEVELS, type Level } from "@/lib/profile-completion"

// „Szólunk, ha lesz szabad hely”: a feliratkozás feltétele. A posztok és a „Mire szól?” a Szabad helyek szűrőiből
// jönnek; a szintet nem a szűrőből, hanem küldéskor a matróz profiljából vesszük (lib/open-listings listingLevelsFor),
// így ha szintet vált, a levél is követi. A böngésző és a szerver is ezt használja.

export type AlertCommitment = "egy-verseny" | "szezon"

export type AlertCondition = {
  // Poszt-kulcsok rendezve, ismétlés nélkül; üres: bármely poszt.
  posts: string[]
  // null: egy alkalomra és egész szezonra is.
  commitment: AlertCommitment | null
}

// Fiókonként legfeljebb ennyi feliratkozás lehet.
export const MAX_ALERTS = 5

const ROLE_ORDER = CREW_ROLES.map((role) => role.value as string)

export function normalizeAlertCondition(input: { posts?: unknown; commitment?: unknown }): AlertCondition {
  const posts = Array.isArray(input.posts) ? input.posts.filter((value): value is string => typeof value === "string" && isCrewRoleKey(value)) : []
  const unique = Array.from(new Set(posts)).sort((first, second) => ROLE_ORDER.indexOf(first) - ROLE_ORDER.indexOf(second))
  const commitment = input.commitment === "egy-verseny" || input.commitment === "szezon" ? input.commitment : null
  return { posts: unique, commitment }
}

// A Szabad helyek szűrőiből: a keresőszót és a szint-szűrőt nem vesszük át.
export function alertFromFilters(filters: { posts: string[]; commitment: string }): AlertCondition {
  return normalizeAlertCondition(filters)
}

export function sameAlert(first: AlertCondition, second: AlertCondition) {
  return first.commitment === second.commitment && first.posts.join(",") === second.posts.join(",")
}

export function readLevel(value: unknown): Level | null {
  return (LEVELS as readonly unknown[]).includes(value) ? (value as Level) : null
}

export type AlertAd = { positions: unknown; commitment: string | null; experience_level: string | null }

// Illik-e a hirdetés a feltételhez és a matróz szintjéhez. A „Bármit, segítek” és a poszt nélküli hirdetés minden
// posztra illik; a szint nélküli régi hirdetés haladónak számít.
export function adMatchesAlert(ad: AlertAd, condition: AlertCondition, level: Level | null) {
  if (condition.commitment && ad.commitment !== condition.commitment) return false
  const allowed = listingLevelsFor(level)
  const adLevel = readLevel(ad.experience_level) ?? "halado"
  if (allowed && !allowed.includes(adLevel)) return false
  if (condition.posts.length === 0) return true
  const roles = normalizeCrewRoles(ad.positions)
  return roles.length === 0 || roles.includes("mancsaft") || roles.some((role) => condition.posts.includes(role))
}

const POST_NAMES = new Map(CREW_ROLES.map((role) => [role.value as string, role.value === "mancsaft" ? "bármi (segítő legénység)" : role.shortLabel]))

// A feltétel felsorolva: a panelen, a levélben és a beállításoknál. level: undefined, ha még nincs fiók (vendég).
export function describeAlert(condition: AlertCondition, level: Level | null | undefined): { label: string; value: string }[] {
  const named = condition.posts.filter((post) => post !== "mancsaft").map((post) => POST_NAMES.get(post) ?? post)
  const posts = condition.posts.length === 0 ? "bármely poszt" : named.length === 0 ? "bármi (segítő legénység)" : `${named.join(", ")}, vagy bármi (segítő legénység)`
  const levelText =
    level === undefined
      ? "a profilodban megadott szinted szerint"
      : level === "kezdo"
        ? "kezdőbarát helyek, a profilod szerint"
        : level === "halado"
          ? "kezdőbarát és haladó helyek, a profilod szerint"
          : "minden szint"
  const commitment = condition.commitment === "egy-verseny" ? "egy alkalomra" : condition.commitment === "szezon" ? "egész szezonra" : "egy alkalomra és egész szezonra is"
  return [
    { label: "Poszt", value: posts },
    { label: "Szint", value: levelText },
    { label: "Mire", value: commitment },
  ]
}

// Egy sorban, a beállítások listájához: „Orrban, vagy bármi (segítő legénység) · egész szezonra”.
export function alertSummary(condition: AlertCondition) {
  const [posts, , commitment] = describeAlert(condition, null)
  return `${posts.value[0].toUpperCase()}${posts.value.slice(1)} · ${commitment.value}`
}
