import { generateKeyPairSync, createVerify } from "node:crypto"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { SupabaseClient } from "@supabase/supabase-js"
import {
  APPLE_TEAM_ID,
  appleClientSecret,
  appleSubject,
  decodeJwtPayload,
  exchangeAppleCode,
  readAppleKey,
  revokeAppleSignIn,
  revokeAppleToken,
} from "./apple-signin"

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" })
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString()
const key = { keyId: "ABC123DEFG", privateKey: pem }

function fakeIdToken(payload: Record<string, unknown>) {
  return `${Buffer.from("{}").toString("base64url")}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("readAppleKey", () => {
  it("elfogadja a .p8 szövegét sortörésekkel, \\n-nel és fejléc nélkül is", () => {
    expect(readAppleKey("KEY", pem)?.privateKey).toBe(pem.trim())
    expect(readAppleKey("KEY", pem.trim().replace(/\n/g, "\\n"))?.privateKey).toBe(pem.trim())
    const body = pem.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "")
    const fromBody = readAppleKey("KEY", body)
    expect(fromBody?.privateKey.startsWith("-----BEGIN PRIVATE KEY-----\n")).toBe(true)
    expect(() => appleClientSecret(fromBody!, "com.matrozkereso.app")).not.toThrow()
  })

  it("hiányzó beállításnál null", () => {
    expect(readAppleKey(undefined, pem)).toBeNull()
    expect(readAppleKey("KEY", " ")).toBeNull()
  })
})

describe("appleClientSecret", () => {
  it("ES256-tal aláírt JWT az Apple előírt mezőivel", () => {
    const now = 1_800_000_000
    const secret = appleClientSecret(key, "com.matrozkereso.app.teszt", now)
    const [header, claims, signature] = secret.split(".")
    expect(JSON.parse(Buffer.from(header, "base64url").toString())).toEqual({ alg: "ES256", kid: "ABC123DEFG", typ: "JWT" })
    expect(decodeJwtPayload(secret)).toEqual({
      iss: APPLE_TEAM_ID,
      iat: now,
      exp: now + 600,
      aud: "https://appleid.apple.com",
      sub: "com.matrozkereso.app.teszt",
    })
    const raw = Buffer.from(signature, "base64url")
    expect(raw).toHaveLength(64)
    const valid = createVerify("SHA256").update(`${header}.${claims}`).verify({ key: publicKey, dsaEncoding: "ieee-p1363" }, raw)
    expect(valid).toBe(true)
  })
})

describe("appleSubject", () => {
  it("az Apple-identitás sub-ja, más szolgáltatónál null", () => {
    const apple = { provider: "apple", id: "001.abc", identity_data: { sub: "001.abc" } }
    const google = { provider: "google", id: "123", identity_data: { sub: "123" } }
    expect(appleSubject({ identities: [google, apple] } as never)).toBe("001.abc")
    expect(appleSubject({ identities: [google] } as never)).toBeNull()
    expect(appleSubject({ identities: undefined })).toBeNull()
  })
})

describe("exchangeAppleCode", () => {
  it("beváltja a kódot, és csak az egyező fiókot és appot fogadja el", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ refresh_token: "r.1", id_token: fakeIdToken({ sub: "001.abc", aud: "com.matrozkereso.app" }) }),
    )
    const result = await exchangeAppleCode(key, "com.matrozkereso.app", "code-1", "001.abc", fetchMock as never)
    expect(result).toEqual({ ok: true, refreshToken: "r.1" })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://appleid.apple.com/auth/token")
    const body = init.body as URLSearchParams
    expect(body.get("grant_type")).toBe("authorization_code")
    expect(body.get("code")).toBe("code-1")
    expect(body.get("client_id")).toBe("com.matrozkereso.app")
    expect(decodeJwtPayload(body.get("client_secret"))?.sub).toBe("com.matrozkereso.app")

    const otherUser = await exchangeAppleCode(key, "com.matrozkereso.app", "code-1", "001.other", fetchMock as never)
    expect(otherUser.ok).toBe(false)
    const otherApp = await exchangeAppleCode(key, "com.matrozkereso.app.teszt", "code-1", "001.abc", fetchMock as never)
    expect(otherApp.ok).toBe(false)
  })

  it("az Apple hibáját visszaadja", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: "invalid_grant" }, 400))
    const result = await exchangeAppleCode(key, "com.matrozkereso.app", "old", "001.abc", fetchMock as never)
    expect(result).toEqual({ ok: false, reason: "Apple 400: invalid_grant" })
  })
})

describe("revokeAppleToken", () => {
  it("a refresh tokent küldi a revoke végpontra", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 200 }))
    expect(await revokeAppleToken(key, "com.matrozkereso.app", "r.1", fetchMock as never)).toEqual({ ok: true })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://appleid.apple.com/auth/revoke")
    const body = init.body as URLSearchParams
    expect(body.get("token")).toBe("r.1")
    expect(body.get("token_type_hint")).toBe("refresh_token")
    expect(body.get("client_id")).toBe("com.matrozkereso.app")
  })
})

describe("revokeAppleSignIn", () => {
  function adminWith(row: { client_id: string; refresh_token: string } | null, error: unknown = null) {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: row, error }) }
    return { from: vi.fn(() => query) } as unknown as SupabaseClient
  }
  const appleUser = { id: "u1", identities: [{ provider: "apple", id: "001.abc", identity_data: { sub: "001.abc" } }] } as never
  const emailUser = { id: "u2", identities: [{ provider: "email", id: "u2", identity_data: {} }] } as never

  it("visszavonja a mentett tokent", async () => {
    vi.stubEnv("APPLE_SIWA_KEY_ID", key.keyId)
    vi.stubEnv("APPLE_SIWA_KEY_P8", pem)
    const fetchMock = vi.fn(async () => new Response("", { status: 200 }))
    const admin = adminWith({ client_id: "com.matrozkereso.app.teszt", refresh_token: "r.9" })
    expect(await revokeAppleSignIn(admin, appleUser, fetchMock as never)).toBe("revoked")
    expect(admin.from).toHaveBeenCalledWith("apple_signin_tokens")
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body?.toString()).toContain("token=r.9")
  })

  it("token nélkül nem hív, Apple-fióknál naplóz", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    const fetchMock = vi.fn()
    expect(await revokeAppleSignIn(adminWith(null), emailUser, fetchMock as never)).toBe("not-apple")
    expect(errorLog).not.toHaveBeenCalled()
    expect(await revokeAppleSignIn(adminWith(null), appleUser, fetchMock as never)).toBe("no-token")
    expect(errorLog).toHaveBeenCalledTimes(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("hibánál nem dob, csak naplóz", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubEnv("APPLE_SIWA_KEY_ID", key.keyId)
    vi.stubEnv("APPLE_SIWA_KEY_P8", pem)
    const row = { client_id: "com.matrozkereso.app", refresh_token: "r.1" }
    const failing = vi.fn(async () => new Response("invalid_client", { status: 400 }))
    expect(await revokeAppleSignIn(adminWith(row), appleUser, failing as never)).toBe("failed")
    const throwing = vi.fn(async () => {
      throw new Error("hálózat")
    })
    expect(await revokeAppleSignIn(adminWith(row), appleUser, throwing as never)).toBe("failed")
    expect(await revokeAppleSignIn(adminWith(null, new Error("db")), appleUser, failing as never)).toBe("failed")
    vi.stubEnv("APPLE_SIWA_KEY_P8", "")
    expect(await revokeAppleSignIn(adminWith(row), appleUser, failing as never)).toBe("failed")
    expect(errorLog).toHaveBeenCalledTimes(4)
  })
})
