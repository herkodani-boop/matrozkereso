import { createHmac, timingSafeEqual } from "node:crypto"

// A levelekben lévő személyre szóló linkek. Aláírt azonosítók, ezért nem kell hozzájuk tábla és belépés sem.
// Az "answer" egyetlen esemény egyetlen címzettjének válaszát engedi, a "settings" a levelek ki- és bekapcsolását, az
// "application" egyetlen jelentkezés visszavonását.
// Elérhetőséghez vagy a fiókhoz egyik sem ad hozzáférést.

const ANSWER = 1
const SETTINGS = 2
const APPLICATION = 3
const SIGNATURE_BYTES = 16
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Külön kulcs, amit a szerver titkából származtatunk: így nem kell új környezeti változót beállítani.
function signingKey() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error("A levéllinkek aláírásához hiányzik a szerver kulcsa.")
  return createHmac("sha256", secret).update("matrozkereso:level-linkek:1").digest()
}

function sign(payload: Buffer) {
  return createHmac("sha256", signingKey()).update(payload).digest().subarray(0, SIGNATURE_BYTES)
}

function seal(payload: Buffer) {
  return Buffer.concat([payload, sign(payload)]).toString("base64url")
}

function open(token: string, kind: number, length: number) {
  if (!/^[\w-]{20,120}$/.test(token)) return null
  const bytes = Buffer.from(token, "base64url")
  if (bytes.length !== length + SIGNATURE_BYTES || bytes[0] !== kind) return null
  const payload = bytes.subarray(0, length)
  return timingSafeEqual(bytes.subarray(length), sign(payload)) ? payload : null
}

function uuidToBytes(id: string) {
  if (!UUID.test(id)) throw new Error("Érvénytelen azonosító a levéllinkben.")
  return Buffer.from(id.replaceAll("-", ""), "hex")
}

function bytesToUuid(bytes: Buffer) {
  const hex = bytes.toString("hex")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// lastDay: az esemény utolsó napja. A link még másnap is megnyílik, utána lejár.
export function createAnswerToken(userId: string, eventId: string, lastDay: string) {
  const expires = Buffer.alloc(4)
  expires.writeUInt32BE(Math.floor(new Date(`${lastDay}T00:00:00Z`).getTime() / 1000) + 2 * 86_400)
  return seal(Buffer.concat([Buffer.from([ANSWER]), uuidToBytes(userId), uuidToBytes(eventId), expires]))
}

export function readAnswerToken(token: string, now = Date.now()) {
  const payload = open(token, ANSWER, 37)
  if (!payload) return null
  return {
    userId: bytesToUuid(payload.subarray(1, 17)),
    eventId: bytesToUuid(payload.subarray(17, 33)),
    expired: payload.readUInt32BE(33) * 1000 < now,
  }
}

// A leiratkozásnak régi levélből is működnie kell, ezért ez nem jár le.
export function createSettingsToken(userId: string) {
  return seal(Buffer.concat([Buffer.from([SETTINGS]), uuidToBytes(userId)]))
}

export function readSettingsToken(token: string) {
  const payload = open(token, SETTINGS, 17)
  return payload ? bytesToUuid(payload.subarray(1, 17)) : null
}

// Nem jár le: a jelentkezés állapotát a visszavonáskor úgyis az adatbázis dönti el.
export function createApplicationToken(applicationId: string) {
  return seal(Buffer.concat([Buffer.from([APPLICATION]), uuidToBytes(applicationId)]))
}

export function readApplicationToken(token: string) {
  const payload = open(token, APPLICATION, 17)
  return payload ? bytesToUuid(payload.subarray(1, 17)) : null
}
