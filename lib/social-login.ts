import type { User } from "@supabase/supabase-js"
import type { PendingApplication } from "@/components/listing/application"

export type SocialProvider = "google" | "facebook"

export const PROVIDER_NAMES: Record<SocialProvider, string> = { google: "Google", facebook: "Facebook" }

// Melyik közösségi belépés látszik. A teszten mindkettő. Élesen csak az, amelyiknek a beállítása már kész a
// Supabase-ben és a szolgáltatónál: a Google 2026. december 11. óta; a Facebook a Meta-alkalmazás élesítése után jön.
const environment = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV
export const SOCIAL_PROVIDERS: SocialProvider[] = environment === "production" ? ["google"] : ["google", "facebook"]

export function isSocialProvider(value: unknown): value is SocialProvider {
  return value === "google" || value === "facebook"
}

// Akinek a fiókja Google- vagy Facebook-belépéssel jött létre, annak a regisztráció adatait (telefonszám,
// születési dátum, ÁSZF) utólag kérjük be. Hogy megtette, azt a szerver jegyzi az app_metadata mezőben, amelyet
// a felhasználó maga nem írhat. Aki e-mail-címmel regisztrált, és később kapcsolta hozzá a Google-t, azt nem érinti.
export function needsProfileCompletion(user: Pick<User, "app_metadata"> | null | undefined) {
  const metadata = user?.app_metadata
  return isSocialProvider(metadata?.provider) && !metadata?.profile_completed_at
}

// Amíg a böngésző a Google-nél vagy a Facebooknál jár, az oldal minden állapota elvész. Ami a visszatérés után
// is kell (a megírt jelentkezés, hogy kapitányként indult-e), azt a böngésző őrzi meg rövid ideig.
const CONTEXT_KEY = "matrozkereso:kozossegi-belepes"
const CONTEXT_MS = 30 * 60_000

export type SocialLoginContext = {
  provider: SocialProvider
  application: PendingApplication | null
  skipper: boolean
}

export function saveSocialLoginContext(context: SocialLoginContext) {
  try {
    window.localStorage.setItem(CONTEXT_KEY, JSON.stringify({ ...context, at: Date.now() }))
  } catch {
    // Privát ablakban nem tárolható: a belépés így is működik, csak a félbehagyott jelentkezést kell újra elküldeni.
  }
}

export function takeSocialLoginContext(): SocialLoginContext | null {
  try {
    const raw = window.localStorage.getItem(CONTEXT_KEY)
    window.localStorage.removeItem(CONTEXT_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Record<string, unknown>
    if (!isSocialProvider(saved.provider) || Date.now() - Number(saved.at) > CONTEXT_MS) return null
    const application = saved.application as Record<string, unknown> | null
    return {
      provider: saved.provider,
      skipper: saved.skipper === true,
      application:
        application && typeof application.listingId === "string"
          ? { listingId: application.listingId, message: typeof application.message === "string" ? application.message : null }
          : null,
    }
  } catch {
    return null
  }
}

export type SocialLoginFailure = "no-email" | "cancelled" | "other"

// A Supabase a hibát a visszatérési cím paramétereiben adja vissza. Ha a Facebook nem adja át az e-mail-címet
// (telefonszámmal készült fiók, vagy a felhasználó nem engedte), a leírásban az e-mail szó szerepel.
export function socialLoginFailure(params: URLSearchParams): SocialLoginFailure | null {
  const error = params.get("error")
  const description = params.get("error_description") ?? ""
  if (!error && !description) return null
  if (/e-?mail/i.test(description)) return "no-email"
  if (error === "access_denied") return "cancelled"
  return "other"
}
