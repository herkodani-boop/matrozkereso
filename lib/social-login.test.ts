import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  needsProfileCompletion,
  saveSocialLoginContext,
  socialLoginFailure,
  takeSocialLoginContext,
} from "@/lib/social-login"

describe("needsProfileCompletion", () => {
  it("a Google- és Facebook-fiókkal regisztráltaktól kér, amíg a szerver nem jelöli késznek", () => {
    expect(needsProfileCompletion({ app_metadata: { provider: "google" } })).toBe(true)
    expect(needsProfileCompletion({ app_metadata: { provider: "facebook", providers: ["facebook"] } })).toBe(true)
    expect(needsProfileCompletion({ app_metadata: { provider: "google", profile_completed_at: "2026-12-11T12:00:00Z" } })).toBe(false)
  })

  it("az e-mail-címmel regisztráltakat nem érinti, akkor sem, ha később a Google-t is hozzákapcsolták", () => {
    expect(needsProfileCompletion({ app_metadata: { provider: "email", providers: ["email", "google"] } })).toBe(false)
    expect(needsProfileCompletion(null)).toBe(false)
  })
})

describe("a belépés előtti állapot megőrzése", () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => vi.useRealTimers())

  it("a visszatérés után egyszer kiolvasható, utána már nem", () => {
    saveSocialLoginContext({ provider: "google", application: { listingId: "hirdetes-1", message: "Szia!" }, skipper: false })
    expect(takeSocialLoginContext()).toEqual({ provider: "google", application: { listingId: "hirdetes-1", message: "Szia!" }, skipper: false })
    expect(takeSocialLoginContext()).toBeNull()
  })

  it("fél óra után már nem számít", () => {
    vi.useFakeTimers()
    saveSocialLoginContext({ provider: "facebook", application: null, skipper: true })
    vi.advanceTimersByTime(31 * 60_000)
    expect(takeSocialLoginContext()).toBeNull()
  })

  it("a sérült vagy idegen tartalmat elveti", () => {
    window.localStorage.setItem("matrozkereso:kozossegi-belepes", "nem json")
    expect(takeSocialLoginContext()).toBeNull()
    window.localStorage.setItem("matrozkereso:kozossegi-belepes", JSON.stringify({ provider: "twitter", at: Date.now() }))
    expect(takeSocialLoginContext()).toBeNull()
  })
})

describe("socialLoginFailure", () => {
  it("felismeri, ha a szolgáltató nem adta át az e-mail-címet", () => {
    const params = new URLSearchParams({ error: "server_error", error_description: "Error getting user email from external provider" })
    expect(socialLoginFailure(params)).toBe("no-email")
  })

  it("a megszakított belépést és az egyéb hibát külön kezeli", () => {
    expect(socialLoginFailure(new URLSearchParams({ error: "access_denied", error_description: "Permissions error" }))).toBe("cancelled")
    expect(socialLoginFailure(new URLSearchParams({ error: "server_error", error_description: "Unable to exchange external code" }))).toBe("other")
    expect(socialLoginFailure(new URLSearchParams({ code: "abc" }))).toBeNull()
  })
})

describe("melyik gomb látszik", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it("élesen csak a Google, amíg a Facebook beállítása nincs kész; a teszten mindkettő", async () => {
    vi.resetModules()
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production")
    expect((await import("@/lib/social-login")).SOCIAL_PROVIDERS).toEqual(["google"])
    vi.resetModules()
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview")
    expect((await import("@/lib/social-login")).SOCIAL_PROVIDERS).toEqual(["google", "facebook"])
  })
})

describe("az appban a natív belépések", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it("böngészőben a webes gombok, az appban csak a natívak, és csak ha az app ismeri a bővítményt", async () => {
    vi.resetModules()
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview")
    const { socialProvidersFor } = await import("@/lib/social-login")
    expect(socialProvidersFor(null, false)).toEqual(["google", "facebook"])
    expect(socialProvidersFor("ios", true)).toEqual(["apple", "google"])
    expect(socialProvidersFor("android", true)).toEqual(["google"])
    expect(socialProvidersFor("ios", false)).toEqual([])
  })

  it("élesen az appban is a natív belépések, böngészőben csak a Google", async () => {
    vi.resetModules()
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production")
    const { socialProvidersFor } = await import("@/lib/social-login")
    expect(socialProvidersFor("ios", true)).toEqual(["apple", "google"])
    expect(socialProvidersFor("android", true)).toEqual(["google"])
    expect(socialProvidersFor(null, false)).toEqual(["google"])
  })

  it("az Apple-fiókkal regisztráltaktól is bekéri a profil adatait, a névelő az Apple előtt „az”", async () => {
    const { needsProfileCompletion, providerWithArticle } = await import("@/lib/social-login")
    expect(needsProfileCompletion({ app_metadata: { provider: "apple" } })).toBe(true)
    expect(providerWithArticle("apple", true)).toBe("Az Apple")
    expect(providerWithArticle("google")).toBe("a Google")
  })
})
