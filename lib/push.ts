import { createSign } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import { selectByIds } from "@/lib/team-mail-data"

// Push-értesítés a telefonos alkalmazásba (elesites.md 4.8, 3. lépés), a Firebase Cloud Messaging HTTP v1 felületén.
// Ugyanazokra az eseményekre megy, mint a levél (új jelentkező, döntés, 3 napon belüli változás, meghívó, válaszra
// váró esemény), a levél mellett. Kulcsonként és felhasználónként egyszer: a push_log sora foglalja le
// (push-notifications-migration.sql). A Profilom › Értesítések alatt kikapcsolható (email_preferences.push).
// Hibát nem dob: ha nem megy el, az nem állítja meg azt, ami miatt küldtük.
//
// Beállítás: FIREBASE_SERVICE_ACCOUNT, a Firebase „matrozkereso” projektjének szolgáltatásfiók-kulcsa (Project settings ›
// Service accounts › Generate new private key), a JSON egyben vagy base64-ben. Nélküle csak naplózunk.

export type PushMessage = { title: string; body: string; url: string }
export type PushItem = { userId: string; key: string; message: PushMessage }

type ServiceAccount = { project_id: string; client_email: string; private_key: string }

const SCOPE = "https://www.googleapis.com/auth/firebase.messaging"
const TOKEN_URL = "https://oauth2.googleapis.com/token"
const BRAND_COLOR = "#087f5b"
const TITLE_MAX = 80
const BODY_MAX = 180

export function readServiceAccount(raw = process.env.FIREBASE_SERVICE_ACCOUNT): ServiceAccount | null {
  const value = raw?.trim()
  if (!value) return null
  try {
    const json = value.startsWith("{") ? value : Buffer.from(value, "base64").toString("utf8")
    const parsed = JSON.parse(json) as Partial<ServiceAccount>
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null
    return { project_id: parsed.project_id, client_email: parsed.client_email, private_key: parsed.private_key.replace(/\\n/g, "\n") }
  } catch {
    return null
  }
}

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url")
}

// A Google OAuth-hoz aláírt kérés (RS256), egy óráig érvényes.
export function signServiceJwt(account: ServiceAccount, nowSeconds = Math.floor(Date.now() / 1000)) {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))
  const claims = base64url(JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: nowSeconds, exp: nowSeconds + 3600 }))
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(account.private_key)
  return `${header}.${claims}.${base64url(signature)}`
}

let cachedToken: { value: string; expiresAt: number; email: string } | null = null

async function accessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.email === account.client_email && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signServiceJwt(account) }),
    signal: AbortSignal.timeout(10_000),
  })
  const result = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string }
  if (!response.ok || !result.access_token) throw new Error(`Firebase-hozzáférés: ${response.status} ${result.error ?? ""}`.trim())
  cachedToken = { value: result.access_token, expiresAt: Date.now() + (result.expires_in ?? 3600) * 1000, email: account.client_email }
  return result.access_token
}

function shorten(value: string, max: number) {
  const clean = value.replace(/\s+/g, " ").trim()
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

// Csak az oldalon belüli címet visszük tovább: a koppintás ezt nyitja meg az appban.
export function safePath(url: string) {
  return /^\/(?!\/)[^\s\\]*$/.test(url) ? url : "/"
}

export function buildFcmMessage(token: string, key: string, message: PushMessage) {
  return {
    message: {
      token,
      notification: { title: shorten(message.title, TITLE_MAX), body: shorten(message.body, BODY_MAX) },
      data: { url: safePath(message.url), key },
      android: {
        priority: "high",
        // Ugyanarról a dologról (a kulcs első két része, például event-update:<esemény>) az újabb a régit cseréli le.
        notification: { icon: "ic_stat_matroz", color: BRAND_COLOR, tag: key.split(":").slice(0, 2).join(":").slice(0, 64), default_sound: true },
      },
      apns: { payload: { aps: { sound: "default", "thread-id": key.split(":")[0] } } },
    },
  }
}

// Az azonosító már nem él (az appot törölték, vagy más projekthez tartozik): a sort töröljük.
export function isDeadToken(status: number, body: unknown) {
  const details = (body as { error?: { status?: string; details?: { errorCode?: string }[] } } | null)?.error
  const codes = [details?.status, ...(details?.details ?? []).map((detail) => detail.errorCode)]
  return status === 404 || codes.includes("UNREGISTERED") || codes.includes("SENDER_ID_MISMATCH")
}

type Device = { id: number; user_id: string; token: string }

async function sendToDevice(account: ServiceAccount, device: Device, key: string, message: PushMessage): Promise<"sent" | "dead" | "failed"> {
  try {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await accessToken(account)}`, "Content-Type": "application/json" },
      body: JSON.stringify(buildFcmMessage(device.token, key, message)),
      signal: AbortSignal.timeout(10_000),
    })
    if (response.ok) return "sent"
    const body = await response.json().catch(() => null)
    if (isDeadToken(response.status, body)) return "dead"
    console.error("Push-értesítés küldési hiba:", response.status, JSON.stringify(body)?.slice(0, 500))
    return "failed"
  } catch (error) {
    console.error("Push-értesítés küldési hiba:", error)
    return "failed"
  }
}

// Kinek mehet push: aktív fiók, nem kapcsolta ki, és van bejelentkezett telefonja.
async function loadReceivers(adminClient: SupabaseClient, userIds: string[]) {
  const [users, preferences, devices] = await Promise.all([
    selectByIds<{ id: string }>(userIds, (chunk, from, to) =>
      adminClient.from("users").select("id").in("id", chunk).eq("is_deleted", false).eq("is_banned", false).order("id").range(from, to)),
    selectByIds<{ user_id: string; push: boolean }>(userIds, (chunk, from, to) =>
      adminClient.from("email_preferences").select("user_id, push").in("user_id", chunk).order("user_id").range(from, to)),
    selectByIds<Device>(userIds, (chunk, from, to) =>
      adminClient.from("push_devices").select("id, user_id, token").in("user_id", chunk).order("id").range(from, to)),
  ])
  const active = new Set(users.map((row) => String(row.id)))
  const off = new Set(preferences.filter((row) => row.push === false).map((row) => String(row.user_id)))
  const byUser = new Map<string, Device[]>()
  for (const device of devices) {
    const userId = String(device.user_id)
    if (!active.has(userId) || off.has(userId)) continue
    byUser.set(userId, [...(byUser.get(userId) ?? []), device])
  }
  return byUser
}

// Visszaadja, hány felhasználóhoz ment ki. Ugyanaz a kulcs egy felhasználónak csak egyszer megy.
export async function sendPushes(adminClient: SupabaseClient, items: PushItem[]): Promise<number> {
  if (items.length === 0) return 0
  const account = readServiceAccount()
  if (!account) {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) console.error("A FIREBASE_SERVICE_ACCOUNT nem olvasható.")
    return 0
  }
  try {
    const unique = new Map(items.map((item) => [`${item.userId}|${item.key}`, item]))
    const receivers = await loadReceivers(adminClient, Array.from(new Set(items.map((item) => item.userId))))
    const due = Array.from(unique.values()).filter((item) => receivers.has(item.userId))
    if (due.length === 0) return 0

    // Lefoglalás: amelyik hívás beírja a sort, az küld.
    const { data: claimed, error: claimError } = await adminClient
      .from("push_log")
      .upsert(due.map((item) => ({ user_id: item.userId, key: item.key })), { onConflict: "user_id,key", ignoreDuplicates: true })
      .select("user_id, key")
    if (claimError) throw claimError
    const claimedKeys = new Set((claimed ?? []).map((row) => `${row.user_id}|${row.key}`))

    let delivered = 0
    const dead: number[] = []
    for (const item of due) {
      if (!claimedKeys.has(`${item.userId}|${item.key}`)) continue
      const results = await Promise.all((receivers.get(item.userId) ?? []).map(async (device) => {
        const result = await sendToDevice(account, device, item.key, item.message)
        if (result === "dead") dead.push(device.id)
        return result
      }))
      if (results.includes("sent")) {
        delivered += 1
        continue
      }
      // Egy telefonra sem ment el: a foglalás visszavonása, hogy egy későbbi próbálkozás elküldhesse.
      const { error } = await adminClient.from("push_log").delete().eq("user_id", item.userId).eq("key", item.key)
      if (error) console.error("A push-foglalás visszavonási hibája:", error)
    }
    if (dead.length > 0) {
      const { error } = await adminClient.from("push_devices").delete().in("id", dead)
      if (error) console.error("A lejárt push-azonosítók törlési hibája:", error)
    }
    return delivered
  } catch (error) {
    console.error("Push-értesítés hiba:", error)
    return 0
  }
}
