import { describe, expect, it } from "vitest"
import { buildDigests, buildUrgentMails, countAnswers, findAttendanceNews, isUrgent, type AnswersByEvent, type EventUpdate, type MailEvent, type MailPreferences, type MailTeam, type Withdrawal } from "./team-digest"

const TODAY = "2027-04-20"
const SINCE = "2027-04-19T16:00:00.000Z"
const AFTER = "2027-04-20T09:00:00.000Z"
const BEFORE = "2027-04-18T09:00:00.000Z"

function event(id: string, startDate: string, overrides: Partial<MailEvent> = {}): MailEvent {
  return { id, boatId: "sirocco", boatName: "Sirocco", title: id, type: "Edzés", startDate, endDate: null, meetingTime: null, location: "Balatonfüred", ...overrides }
}

function update(target: MailEvent, kind: EventUpdate["kind"], overrides: Partial<EventUpdate> = {}): EventUpdate {
  const { id, boatId, boatName, ...snapshot } = target
  return { id: 1, eventId: id, boatId, boatName, kind, snapshot, affectedIds: [], goingIds: [], createdAt: AFTER, urgentSentAt: null, ...overrides }
}

const answers = (rows: Record<string, Record<string, string>>): AnswersByEvent =>
  new Map(Object.entries(rows).map(([eventId, byUser]) => [eventId, new Map(Object.entries(byUser))]))

const team: MailTeam = { boatId: "sirocco", captainId: "daniel", members: [{ userId: "anna", since: null }, { userId: "gergo", since: null }] }

function digests(overrides: Partial<Parameters<typeof buildDigests>[0]> = {}) {
  return buildDigests({ todayKey: TODAY, events: [], updates: [], teams: [team], answers: new Map(), preferences: new Map(), sinceFor: () => SINCE, ...overrides })
}

const summary = (list: ReturnType<typeof buildDigests>) => Object.fromEntries(list.map((digest) => [digest.userId, digest.items.map((item) => `${item.kind}:${item.event.id}`)]))

describe("buildDigests", () => {
  it("sends nothing when there is no news, even if events are unanswered", () => {
    expect(digests({ events: [event("tolnay", "2027-05-01")] })).toEqual([])
  })

  it("lists new events for members who have not answered, never for the captain", () => {
    const opener = event("evadnyito", "2027-05-08")
    expect(summary(digests({ events: [opener], updates: [update(opener, "new")], answers: answers({ evadnyito: { gergo: "confirmed", daniel: "confirmed" } }) }))).toEqual({ anna: ["new:evadnyito"] })
  })

  it("adds other unanswered events when a letter goes out anyway", () => {
    const opener = event("evadnyito", "2027-05-08")
    const memorial = event("tolnay", "2027-05-01")
    const far = event("oszi", "2027-09-01")
    const result = digests({ events: [far, opener, memorial], updates: [update(opener, "new")], answers: answers({ tolnay: { daniel: "confirmed", gergo: "confirmed" }, evadnyito: { gergo: "declined" } }) })
    expect(summary(result)).toEqual({ anna: ["new:evadnyito", "waiting:tolnay"] })
    expect(result[0].items[1]).toMatchObject({ going: 2, crew: 3, daysLeft: 11 })
  })

  it("reminds non-answering members exactly 7 and 2 days before", () => {
    expect(summary(digests({ events: [event("het", "2027-04-27"), event("hat", "2027-04-26")] })).anna).toEqual(["waiting:hat", "waiting:het"])
    expect(summary(digests({ events: [event("ketto", "2027-04-22")] })).anna).toEqual(["waiting:ketto"])
    expect(digests({ events: [event("harom", "2027-04-23")] })).toEqual([])
  })

  it("compares a change with the state before the first edit", () => {
    const now = event("edzes", "2027-04-29", { meetingTime: "08:30:00" })
    const first = update({ ...now, meetingTime: "09:00:00" }, "changed", { createdAt: "2027-04-20T08:00:00.000Z" })
    const second = update({ ...now, meetingTime: "10:00:00" }, "changed", { createdAt: "2027-04-20T10:00:00.000Z" })
    const result = digests({ events: [now], updates: [second, first], answers: answers({ edzes: { anna: "confirmed", gergo: "declined" } }) })
    expect(summary(result)).toEqual({ anna: ["changed:edzes"] })
    expect(result[0].items[0]).toMatchObject({ before: { meetingTime: "09:00:00" }, answer: "confirmed", canAnswer: true })
  })

  it("stays quiet when an edit was undone", () => {
    const now = event("edzes", "2027-04-29")
    expect(digests({ events: [now], updates: [update(now, "changed"), update({ ...now, location: "Csopak" }, "changed", { createdAt: "2027-04-20T10:00:00.000Z" })], answers: answers({ edzes: { anna: "confirmed", gergo: "confirmed" } }) })).toEqual([])
  })

  it("ignores updates from before the last letter or before joining", () => {
    const opener = event("evadnyito", "2027-05-08")
    expect(digests({ events: [opener], updates: [update(opener, "new", { createdAt: BEFORE })] })).toEqual([])
    const joinedLater: MailTeam = { ...team, members: [{ userId: "anna", since: "2027-04-20T12:00:00.000Z" }] }
    expect(digests({ events: [opener], updates: [update(opener, "new")], teams: [joinedLater] })).toEqual([])
  })

  it("tells about cancelled events, but not about a same-day typo", () => {
    const gone = event("edzes", "2027-04-29")
    const cancelled = update(gone, "cancelled", { affectedIds: ["anna", "gergo"], goingIds: ["gergo"] })
    expect(summary(digests({ updates: [cancelled] }))).toEqual({ anna: ["cancelled:edzes"], gergo: ["cancelled:edzes"] })
    expect(summary(digests({ updates: [update(gone, "new", { createdAt: "2027-04-20T08:00:00.000Z" }), cancelled] }))).toEqual({ gergo: ["cancelled:edzes"] })
  })

  it("does not repeat what went out urgently, except for those who turned that off", () => {
    const gone = event("edzes", "2027-04-22")
    const cancelled = update(gone, "cancelled", { affectedIds: ["anna", "gergo"], urgentSentAt: AFTER })
    const preferences = new Map<string, MailPreferences>([["gergo", { daily: true, urgent: false }]])
    expect(summary(digests({ updates: [cancelled], preferences }))).toEqual({ gergo: ["cancelled:edzes"] })
  })

  it("leaves out what has already started by the evening", () => {
    const today = event("mai", TODAY, { endDate: "2027-04-22" })
    expect(digests({ events: [today], updates: [update(today, "new")] })).toEqual([])
    expect(digests({ updates: [update(today, "cancelled", { affectedIds: ["anna"] })] })).toEqual([])
  })

  it("respects the daily switch and tells guests only about changes", () => {
    const now = event("edzes", "2027-04-29", { location: "Csopak" })
    const opener = event("evadnyito", "2027-05-08")
    const result = digests({
      events: [now, opener],
      updates: [update({ ...now, location: "Balatonfüred" }, "changed"), update(opener, "new")],
      answers: answers({ edzes: { vendeg: "confirmed" } }),
      preferences: new Map([["anna", { daily: false, urgent: true }], ["gergo", { daily: false, urgent: true }]]),
    })
    expect(summary(result)).toEqual({ vendeg: ["changed:edzes"] })
    expect(result[0].items[0]).toMatchObject({ canAnswer: false })
  })
})

describe("urgent mails", () => {
  it("counts an event as urgent by its old or new date", () => {
    const soon = event("edzes", "2027-04-22")
    const later = event("edzes", "2027-05-20")
    expect(isUrgent(update(soon, "changed"), later, TODAY)).toBe(true)
    expect(isUrgent(update(later, "changed"), soon, TODAY)).toBe(true)
    expect(isUrgent(update(later, "changed"), later, TODAY)).toBe(false)
    expect(isUrgent(update(soon, "cancelled"), null, TODAY)).toBe(true)
    expect(isUrgent(update(event("mult", "2027-04-10"), "cancelled"), null, TODAY)).toBe(false)
  })

  it("skips the captain, those who declined, and those who turned it off", () => {
    const now = event("edzes", "2027-04-22", { meetingTime: "08:30:00" })
    const crew: MailTeam = { ...team, members: ["anna", "gergo", "reka"].map((userId) => ({ userId, since: null })) }
    const mails = buildUrgentMails({
      update: update({ ...now, meetingTime: "09:00:00" }, "changed"),
      current: now,
      team: crew,
      answers: answers({ edzes: { daniel: "confirmed", anna: "confirmed", gergo: "declined", vendeg: "confirmed" } }),
      preferences: new Map([["reka", { daily: true, urgent: false }]]),
    })
    expect(mails.map((mail) => [mail.userId, mail.item.kind === "changed" && mail.item.canAnswer])).toEqual([["anna", true], ["vendeg", false]])
  })

  it("offers a new event only to members who have not answered yet", () => {
    const now = event("edzes", "2027-04-22")
    const mails = buildUrgentMails({ update: update(now, "new"), current: now, team, answers: answers({ edzes: { gergo: "confirmed" } }), preferences: new Map() })
    expect(mails).toEqual([{ userId: "anna", item: { kind: "new", event: now } }])
  })
})

describe("attendance news for the captain", () => {
  const race = event("evadnyito", "2027-05-08")
  const withdrawal = (userId: string, captainKnows = false): Withdrawal => ({ id: userId.length, eventId: "evadnyito", userId, captainKnows })
  const names = (rows: Withdrawal[]) => rows.map((row) => row.userId)

  it("tells who cancelled, unless the answer was restored in the meantime", () => {
    const [news] = findAttendanceNews([withdrawal("anna"), withdrawal("gergo")], [race], answers({ evadnyito: { anna: "declined", gergo: "confirmed" } }))
    expect([names(news.out), names(news.back)]).toEqual([["anna"], []])
    expect(findAttendanceNews([withdrawal("gergo")], [race], answers({ evadnyito: { gergo: "confirmed" } }))).toEqual([])
  })

  it("counts a deleted or unset answer as cancelled", () => {
    expect(names(findAttendanceNews([withdrawal("anna")], [race], new Map())[0].out)).toEqual(["anna"])
    expect(names(findAttendanceNews([withdrawal("anna")], [race], answers({ evadnyito: { anna: "unset" } }))[0].out)).toEqual(["anna"])
  })

  it("tells when someone is coming after all, but never repeats what the captain knows", () => {
    expect(names(findAttendanceNews([withdrawal("anna", true)], [race], answers({ evadnyito: { anna: "confirmed" } }))[0].back)).toEqual(["anna"])
    expect(findAttendanceNews([withdrawal("anna", true)], [race], answers({ evadnyito: { anna: "declined" } }))).toEqual([])
  })

  it("counts guests among those coming, but only the crew among the rest", () => {
    expect(countAnswers(race, team, answers({ evadnyito: { daniel: "confirmed", vendeg: "confirmed", anna: "declined", masik: "declined" } }))).toEqual({ going: 2, declined: 1, open: 1 })
  })
})
