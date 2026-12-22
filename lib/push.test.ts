import { createVerify, generateKeyPairSync } from "node:crypto"
import { describe, expect, it, vi } from "vitest"
import { buildFcmMessage, isDeadToken, readServiceAccount, safePath, signServiceJwt } from "@/lib/push"
import { applicationDecisionPush, listingChangePush, newApplicationPush, reminderPush, teamInvitationPush, urgentPush } from "@/lib/push-messages"
import { pushTarget } from "@/lib/push-client"
vi.mock("@/lib/supabase", () => ({ supabase: {} }))

import { findReminders, type MailEvent, type MailTeam } from "@/lib/team-digest"

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString()
const account = { project_id: "matrozkereso", client_email: "firebase-adminsdk@matrozkereso.iam.gserviceaccount.com", private_key: pem }

describe("Firebase-szolgáltatásfiók", () => {
  it("JSON-ként és base64-ben is olvasható, a \\n sortöréssé válik", () => {
    const json = JSON.stringify({ ...account, private_key: pem.replace(/\n/g, "\\n") })
    expect(readServiceAccount(json)?.private_key).toBe(pem)
    expect(readServiceAccount(Buffer.from(JSON.stringify(account)).toString("base64"))?.client_email).toBe(account.client_email)
    expect(readServiceAccount("")).toBeNull()
    expect(readServiceAccount("{\"project_id\":\"x\"}")).toBeNull()
    expect(readServiceAccount("nem json")).toBeNull()
  })

  it("a Google-nek szóló kérés aláírása ellenőrizhető", () => {
    const jwt = signServiceJwt(account, 1_800_000_000)
    const [header, claims, signature] = jwt.split(".")
    expect(JSON.parse(Buffer.from(claims, "base64url").toString())).toMatchObject({
      iss: account.client_email,
      aud: "https://oauth2.googleapis.com/token",
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      exp: 1_800_003_600,
    })
    expect(createVerify("RSA-SHA256").update(`${header}.${claims}`).verify(publicKey, Buffer.from(signature, "base64url"))).toBe(true)
  })
})

describe("FCM-üzenet", () => {
  it("rövidít, csak oldalon belüli címet visz, és eseményenként egy értesítést tart meg", () => {
    const { message } = buildFcmMessage("token-123", "event-update:abc:42", { title: "x".repeat(200), body: "  sok   szóköz ", url: "https://rossz.hu" })
    expect(message.notification.title).toHaveLength(80)
    expect(message.notification.body).toBe("sok szóköz")
    expect(message.data).toEqual({ url: "/", key: "event-update:abc:42" })
    expect(message.android.notification.tag).toBe("event-update:abc")
    expect(message.apns.payload.aps["thread-id"]).toBe("event-update")
  })

  it("a cím csak / kezdetű, saját oldal lehet", () => {
    expect(safePath("/csapataim?hajo=1")).toBe("/csapataim?hajo=1")
    expect(safePath("//evil.com")).toBe("/")
    expect(safePath("javascript:alert(1)")).toBe("/")
    expect(pushTarget({ url: "/bongeszes" })).toBe("/bongeszes")
    expect(pushTarget({ url: "//evil.com" })).toBeNull()
    expect(pushTarget(null)).toBeNull()
  })

  it("a lejárt azonosítót felismeri, a többi hibát nem", () => {
    expect(isDeadToken(404, { error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } })).toBe(true)
    expect(isDeadToken(400, { error: { status: "INVALID_ARGUMENT", details: [{ errorCode: "UNREGISTERED" }] } })).toBe(true)
    expect(isDeadToken(403, { error: { status: "PERMISSION_DENIED", details: [{ errorCode: "SENDER_ID_MISMATCH" }] } })).toBe(true)
    expect(isDeadToken(400, { error: { status: "INVALID_ARGUMENT", details: [{ errorCode: "INVALID_ARGUMENT" }] } })).toBe(false)
    expect(isDeadToken(503, null)).toBe(false)
  })
})

const event: MailEvent = {
  id: "e1",
  boatId: "b1",
  boatName: "Szélvész",
  title: "Kékszalag",
  type: "Verseny",
  startDate: "2027-07-01",
  endDate: null,
  meetingTime: "08:00:00",
  location: "Balatonfüred",
}

describe("értesítések szövege", () => {
  it("minden eseményhez saját kulcs és a megfelelő oldal", () => {
    expect(newApplicationPush("c1", { id: "a1", applicantName: "Anna", listingTitle: "Kékszalag" })).toMatchObject({ userId: "c1", key: "application-new:a1", message: { title: "Új jelentkező: Anna" } })
    expect(applicationDecisionPush("u1", "accepted", { id: "a1", listingTitle: "Kékszalag", boatName: "Szélvész", decidedAt: "2027-06-01T10:00:00Z" }).message.url).toBe("/")
    expect(applicationDecisionPush("u1", "rejected", { id: "a1", listingTitle: "Kékszalag", boatName: null, decidedAt: "2027-06-01T10:00:00Z" }).key).toMatch(/^application-rejected:a1:/)
    expect(teamInvitationPush("u1", { id: "i1", captainName: "Péter", boatName: "Szélvész", path: "/accept-team-invite?token=t" }).message.url).toBe("/accept-team-invite?token=t")
    expect(reminderPush("u1", event, 2)).toMatchObject({ key: "reminder:e1:2", message: { title: "Jössz? Két nap múlva: Kékszalag", url: "/csapataim?hajo=b1" } })
  })

  it("a visszavont, majd újra megadott elfogadásról is szól", () => {
    const application = { id: "a1", listingTitle: "Kékszalag", boatName: "Szélvész" }
    const first = applicationDecisionPush("u1", "accepted", { ...application, decidedAt: "2027-06-01T10:00:00Z" })
    const revoked = applicationDecisionPush("u1", "revoked", { ...application, decidedAt: "2027-06-02T10:00:00Z" })
    const second = applicationDecisionPush("u1", "accepted", { ...application, decidedAt: "2027-06-03T10:00:00Z" })
    expect(revoked.message).toMatchObject({ title: "Visszavonták az elfogadást", url: "/" })
    expect(new Set([first.key, revoked.key, second.key]).size).toBe(3)
  })

  it("a sürgős változás a levél tárgyát mondja", () => {
    const push = urgentPush("u1", 42, { kind: "cancelled", event: { ...event, startDate: "2027-06-29" } }, "Kiss Péter", "2027-06-28")
    expect(push.key).toBe("event-update:e1:42")
    expect(push.message.title).toBe("Elmarad a holnapi verseny")
    const changed = urgentPush("u1", 43, { kind: "changed", event, before: { ...event, startDate: "2027-06-30" }, answer: "open", canAnswer: true }, null, "2027-06-29")
    expect(changed.message.title).toBe("Változott a holnapi verseny")
    expect(changed.message.body).toContain("8:00")
  })
})

describe("emlékeztető", () => {
  const team: MailTeam = { boatId: "b1", captainId: "c1", members: [{ userId: "u1", since: null }, { userId: "u2", since: null }, { userId: "u3", since: null }] }
  const answers = new Map([["e1", new Map([["u2", "confirmed"], ["u3", "declined"]])]])

  it("7 és 2 nappal előtte a még nem válaszolt tagoknak", () => {
    expect(findReminders({ todayKey: "2027-06-24", events: [event], teams: [team], answers })).toEqual([{ userId: "u1", event, daysLeft: 7 }])
    expect(findReminders({ todayKey: "2027-06-29", events: [event], teams: [team], answers })).toHaveLength(1)
    expect(findReminders({ todayKey: "2027-06-28", events: [event], teams: [team], answers })).toEqual([])
  })
})

describe("a jelentkező push-értesítése a hirdetés változásáról", () => {
  const change = {
    applicationId: "a1",
    status: "accepted" as const,
    listing: { id: "l1", title: "Kékszalag", commitment: null, boatName: "Szélvész" },
    before: { startDate: "2027-07-01", endDate: null, location: "Balatonfüred" },
    now: { startDate: "2027-07-01", endDate: null, location: "Tihany" },
  }

  it("csak 3 napon belül, állapotonként saját kulccsal", () => {
    expect(listingChangePush("u1", change, "2027-06-20")).toBeNull()
    const push = listingChangePush("u1", change, "2027-06-29")
    expect(push?.message.title).toBe("Változott: Kékszalag")
    expect(push?.message.body).toContain("Tihany")
    expect(push?.message.url.startsWith("/hirdetes/")).toBe(true)
    const other = listingChangePush("u1", { ...change, now: { ...change.now, location: "Siófok" } }, "2027-06-29")
    expect(other?.key).not.toBe(push?.key)
    expect(listingChangePush("u1", { ...change, now: null }, "2027-06-30")?.message.title).toBe("Elmarad: Kékszalag")
  })
})
