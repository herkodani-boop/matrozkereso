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
    // Az esemény felvétele után lépett be: tőle nem várunk választ.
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

  it("expects answers from the members of the boat when the event was added", () => {
    expect(answerRates(events, members, attendees, owners, now)).toEqual({ events: 1, answered: { part: 2, whole: 3 }, onTime: { part: 1, whole: 3 } })
  })

  it("skips events of deleted boats and boats without a team", () => {
    expect(answerRates([{ id: "x", boat_id: "torolt", created_at: daysAgo(10) }], members, [], owners, now).events).toBe(0)
    expect(answerRates(events, [], attendees, owners, now)).toEqual({ events: 0, answered: { part: 0, whole: 0 }, onTime: { part: 0, whole: 0 } })
  })
})
