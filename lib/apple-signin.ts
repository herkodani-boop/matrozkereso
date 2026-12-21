import { createSign } from "node:crypto"
import type { SupabaseClient, User } from "@supabase/supabase-js"

// Az Apple-belépés visszavonása fióktörléskor (elesites.md 4.8): az App Store szabálya szerint, ha a fiók Sign in with
// Apple-lel jött létre, a törléskor az Apple-nél is vissza kell vonni a hozzáférést. Ehhez refresh token kell, amit
// csak a belépéskor kapott authorizationCode beváltása ad (kb. 5 percig él). Ezért az app a belépés után elküldi a
// kódot (/api/auth/apple-token), a szerver beváltja, és az apple_signin_tokens táblába menti (csak a szerver látja,
// apple-signin-tokens-migration.sql). A fióktörlés (/api/account/delete) előbb visszavonja, utána töröl.
//
// Beállítás (Vercel, Preview és Production): APPLE_SIWA_KEY_ID és APPLE_SIWA_KEY_P8, egy „Sign in with Apple” jogú
// kulcs az Apple Developerben (Keys). A .p8 szövege egyben, sortörésekkel vagy \n-nel. Nélkülük csak naplózunk.

export const APPLE_TEAM_ID = "M2R23KAMZ2"
// A két iOS-app csomagazonosítója (éles és teszt): ezek a client_id-k.
export const APPLE_CLIENT_IDS = ["com.matrozkereso.app", "com.matrozkereso.app.teszt"] as const
export type AppleClientId = (typeof APPLE_CLIENT_IDS)[number]

const APPLE_AUDIENCE = "https://appleid.apple.com"
const TOKEN_URL = "https://appleid.apple.com/auth/token"
const REVOKE_URL = "https://appleid.apple.com/auth/revoke"
const SECRET_LIFETIME_SECONDS = 600

export type AppleKey = { keyId: string; privateKey: string }

export function isAppleClientId(value: unknown): value is AppleClientId {
  return typeof value === "string" && (APPLE_CLIENT_IDS as readonly string[]).includes(value)
}

export function readAppleKey(keyId = process.env.APPLE_SIWA_KEY_ID, raw = process.env.APPLE_SIWA_KEY_P8): AppleKey | null {
  const id = keyId?.trim()
  let pem = raw?.trim().replace(/\\n/g, "\n")
  if (!id || !pem) return null
  if (!pem.startsWith("-----BEGIN")) {
    const body = pem.replace(/\s+/g, "")
    pem = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join("\n") ?? body}\n-----END PRIVATE KEY-----`
  }
  return { keyId: id, privateKey: pem }
}

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url")
}

// A client_secret: ES256-tal aláírt JWT, a kulcs azonosítójával. Tíz percig érvényes, minden kéréshez újat írunk.
export function appleClientSecret(key: AppleKey, clientId: AppleClientId, nowSeconds = Math.floor(Date.now() / 1000)) {
  const header = base64url(JSON.stringify({ alg: "ES256", kid: key.keyId, typ: "JWT" }))
  const claims = base64url(
    JSON.stringify({ iss: APPLE_TEAM_ID, iat: nowSeconds, exp: nowSeconds + SECRET_LIFETIME_SECONDS, aud: APPLE_AUDIENCE, sub: clientId }),
  )
  const signature = createSign("SHA256").update(`${header}.${claims}`).sign({ key: key.privateKey, dsaEncoding: "ieee-p1363" })
  return `${header}.${claims}.${base64url(signature)}`
}

// Az Apple a beváltáskor közvetlenül, TLS-en adja az azonosítót, ezért az aláírását nem kell újra ellenőrizni.
export function decodeJwtPayload(token: unknown): Record<string, unknown> | null {
  if (typeof token !== "string") return null
  const part = token.split(".")[1]
  if (!part) return null
  try {
    const payload = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as unknown
    return payload && typeof payload === "object" && !Array.isArray(payload) ? (payload as Record<string, unknown>) : null
  } catch {
    return null
  }
}

// A fiók Apple-azonosítója (sub), ha Apple-lel lépett már be.
export function appleSubject(user: Pick<User, "identities">): string | null {
  const identity = user.identities?.find((item) => item.provider === "apple")
  if (!identity) return null
  const sub = identity.identity_data?.sub ?? identity.id
  return typeof sub === "string" && sub ? sub : null
}

type ExchangeResult = { ok: true; refreshToken: string } | { ok: false; reason: string }

// Az authorizationCode beváltása refresh tokenre. Csak akkor fogadjuk el, ha az Apple válaszában lévő fiók és app
// ugyanaz, mint aki most belépett: így más kódjával nem lehet tokent menteni valakinek.
export async function exchangeAppleCode(
  key: AppleKey,
  clientId: AppleClientId,
  code: string,
  expectedSubject: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ExchangeResult> {
  const response = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: appleClientSecret(key, clientId), code, grant_type: "authorization_code" }),
    signal: AbortSignal.timeout(10_000),
  })
  const result = (await response.json().catch(() => ({}))) as { refresh_token?: unknown; id_token?: unknown; error?: unknown }
  if (!response.ok || typeof result.refresh_token !== "string" || !result.refresh_token) {
    return { ok: false, reason: `Apple ${response.status}: ${String(result.error ?? "nincs refresh token")}` }
  }
  const payload = decodeJwtPayload(result.id_token)
  if (payload?.sub !== expectedSubject) return { ok: false, reason: "az Apple-fiók nem egyezik a belépett fiókkal" }
  if (payload?.aud !== clientId) return { ok: false, reason: "az app nem egyezik" }
  return { ok: true, refreshToken: result.refresh_token }
}

export async function revokeAppleToken(
  key: AppleKey,
  clientId: AppleClientId,
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const response = await fetchImpl(REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: appleClientSecret(key, clientId),
      token: refreshToken,
      token_type_hint: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (response.ok) return { ok: true }
  const body = await response.text().catch(() => "")
  return { ok: false, reason: `Apple ${response.status}: ${body.slice(0, 200)}` }
}

export type RevokeOutcome = "revoked" | "no-token" | "not-apple" | "failed"

// Fióktörléskor: a mentett token visszavonása. Hibát nem dob, és a törlést nem akasztja meg; a gondot naplózza.
// A sort nem kell törölni: a fiókkal együtt törlődik (ON DELETE CASCADE).
export async function revokeAppleSignIn(
  adminClient: SupabaseClient,
  user: Pick<User, "id" | "identities">,
  fetchImpl: typeof fetch = fetch,
): Promise<RevokeOutcome> {
  try {
    const { data, error } = await adminClient
      .from("apple_signin_tokens")
      .select("client_id, refresh_token")
      .eq("user_id", user.id)
      .maybeSingle()
    if (error) throw error
    if (!data) {
      if (!appleSubject(user)) return "not-apple"
      console.error(`Fióktörlés: Apple-fiók, de nincs mentett token, az Apple-nél nem tudtuk visszavonni (${user.id}).`)
      return "no-token"
    }
    const key = readAppleKey()
    if (!key) {
      console.error(`Fióktörlés: hiányzik az APPLE_SIWA_KEY_ID vagy az APPLE_SIWA_KEY_P8, az Apple-belépés nincs visszavonva (${user.id}).`)
      return "failed"
    }
    if (!isAppleClientId(data.client_id)) throw new Error(`ismeretlen client_id: ${String(data.client_id)}`)
    const result = await revokeAppleToken(key, data.client_id, String(data.refresh_token), fetchImpl)
    if (!result.ok) {
      console.error(`Fióktörlés: az Apple-belépés visszavonása nem sikerült (${user.id}): ${result.reason}`)
      return "failed"
    }
    return "revoked"
  } catch (error) {
    console.error(`Fióktörlés: az Apple-belépés visszavonása nem sikerült (${user.id}):`, error)
    return "failed"
  }
}
