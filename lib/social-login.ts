import type { User } from "@supabase/supabase-js"
import type { PendingApplication } from "@/components/listing/application"
import type { NativePlatform } from "@/lib/native-app"

export type SocialProvider = "google" | "facebook" | "apple"

export const PROVIDER_NAMES: Record<SocialProvider, string> = { google: "Google", facebook: "Facebook", apple: "Apple" }

// A szolgáltató neve névelővel: „a Google”, „a Facebook”, „az Apple”.
export function providerWithArticle(provider: SocialProvider, capitalized = false) {
  const article = provider === "apple" ? "az" : "a"
  return `${capitalized ? article[0].toUpperCase() + article.slice(1) : article} ${PROVIDER_NAMES[provider]}`
}

// Melyik közösségi belépés látszik. A teszten mindkettő. Élesen csak az, amelyiknek a beállítása már kész a
// Supabase-ben és a szolgáltatónál: a Google 2026. december 11. óta; a Facebook a Meta-alkalmazás élesítése után jön.
const environment = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV
export const SOCIAL_PROVIDERS: SocialProvider[] = environment === "production" ? ["google"] : ["google", "facebook"]

// A telefonos alkalmazásban a belépés natív (lib/native-auth.ts): a Google a beágyazott böngészőben tiltja a
// belépést, az Apple-belépés pedig csak iPhone-on van. Ehhez a Supabase-ben a natív azonosítók is kellenek (a Google
// iOS-es kliense, az Apple a két csomagazonosítóval); élesen akkor kapcsoljuk be, ha az éles Supabase is kész.
export const APP_SOCIAL_PROVIDERS: Record<NativePlatform, SocialProvider[]> =
  environment === "production" ? { ios: [], android: [] } : { ios: ["apple", "google"], android: ["google"] }

// Melyik gomb látszik: böngészőben a SOCIAL_PROVIDERS, az appban a natív belépések, ha az app már ismeri őket
// (a régebbi építésben nincs NativeAuth bővítmény, ott nem mutatunk gombot).
export function socialProvidersFor(platform: NativePlatform | null, nativeLoginAvailable: boolean): SocialProvider[] {
  if (!platform) return SOCIAL_PROVIDERS
  return nativeLoginAvailable ? APP_SOCIAL_PROVIDERS[platform] : []
}

export function isSocialProvider(value: unknown): value is SocialProvider {
  return value === "google" || value === "facebook" || value === "apple"
}

// Akinek a fiókja Google-, Facebook- vagy Apple-belépéssel jött létre, annak a regisztráció adatait (telefonszám,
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
