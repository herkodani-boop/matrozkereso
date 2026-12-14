import { describe, expect, it } from "vitest"
import { answerRates, joinRate, type AttendeeRow, type EventRow, type MemberRow } from "./admin-stats"

const now = new Date("2027-03-01T12:00:00Z")
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()

describe("joinRate", () => {
  it("counts invitations older than a week, and joins within that week", () => {
    expect(joinRate([
      { created_at: daysAgo(20), accepted_at: daysAgo(18), status: "accepted" },
      { created_at: daysAgo(20), accepted_at: daysAgo(5), status: "accepted" },
      { created_at: daysAgo(10), accepted_at: null, status: "expired" },
      { created_at: daysAgo(3), accepted_at: daysAgo(2), status: "accepted" },
      { created_at: daysAgo(15), accepted_at: null, status: "cancelled" },
    ], now)).toEqual({ part: 1, whole: 3 })
  })
})

describe("answerRates", () => {
  const owners = new Map([["sirocco", "kapitany"]])
  const members: MemberRow[] = [
    { boat_id: "sirocco", user_id: "anna", accepted_at: daysAgo(40) },
    { boat_id: "sirocco", user_id: "zsofi", accepted_at: daysAgo(40) },
    { boat_id: "sirocco", user_id: "peter", accepted_at: daysAgo(40) },
    // Az esemény felvétele után lépett be, és az 5 napja még tart.
    { boat_id: "sirocco", user_id: "uj", accepted_at: daysAgo(2) },
    { boat_id: "sirocco", user_id: "kapitany", accepted_at: daysAgo(40) },
  ]
  const events: EventRow[] = [
    { id: "edzes", boat_id: "sirocco", created_at: daysAgo(10) },
    // Még nem telt el 5 nap.
    { id: "verseny", boat_id: "sirocco", created_at: daysAgo(2) },
  ]
  const attendees: AttendeeRow[] = [
    { event_id: "edzes", user_id: "anna", status: "confirmed", created_at: daysAgo(9) },
    { event_id: "edzes", user_id: "zsofi", status: "declined", created_at: daysAgo(3) },
    { event_id: "edzes", user_id: "kapitany", status: "confirmed", created_at: daysAgo(10) },
    { event_id: "edzes", user_id: "peter", status: "unset", created_at: daysAgo(9) },
    { event_id: "verseny", user_id: "anna", status: "confirmed", created_at: daysAgo(1) },
  ]

  it("expects answers from the members of the boat, not from the captain", () => {
    expect(answerRates(events, members, attendees, owners, now)).toEqual({ events: 1, answered: { part: 2, whole: 3 }, onTime: { part: 1, whole: 3 } })
  })

  it("counts the five days of a later member from the day they joined", () => {
    const late = (user_id: string, joinedDaysAgo: number): MemberRow => ({ boat_id: "sirocco", user_id, accepted_at: daysAgo(joinedDaysAgo) })
    const event: EventRow = { id: "tura", boat_id: "sirocco", created_at: daysAgo(30), start_date: "2027-04-10", end_date: null }
    const answer = (user_id: string, answeredDaysAgo: number): AttendeeRow => ({ event_id: "tura", user_id, status: "confirmed", created_at: daysAgo(answeredDaysAgo) })
    const rates = answerRates([event], [late("idoben", 12), late("kesve", 12), late("friss", 3)], [answer("idoben", 8), answer("kesve", 2)], owners, now)
    expect(rates).toEqual({ events: 1, answered: { part: 2, whole: 2 }, onTime: { part: 1, whole: 2 } })
    // Csak a héten indult határidők: a 12 napja belépetteké még igen, a régebbieké nem.
    expect(answerRates([event], [late("regi", 20), late("uj", 6)], [], owners, now, Date.parse(daysAgo(12))).onTime).toEqual({ part: 0, whole: 1 })
  })

  it("expects nothing from someone who joined after the event was over", () => {
    const over: EventRow = { id: "tavalyi", boat_id: "sirocco", created_at: daysAgo(30), start_date: "2027-02-10", end_date: "2027-02-11" }
    const joined = (accepted_at: string): MemberRow[] => [{ boat_id: "sirocco", user_id: "anna", accepted_at }]
    expect(answerRates([over], joined("2027-02-12T09:00:00Z"), [], owners, now).events).toBe(0)
    expect(answerRates([over], joined("2027-02-11T09:00:00Z"), [], owners, now).events).toBe(1)
  })

  it("skips events of deleted boats and boats without a team", () => {
    expect(answerRates([{ id: "x", boat_id: "torolt", created_at: daysAgo(10) }], members, [], owners, now).events).toBe(0)
    expect(answerRates(events, [], attendees, owners, now)).toEqual({ events: 0, answered: { part: 0, whole: 0 }, onTime: { part: 0, whole: 0 } })
  })
})
