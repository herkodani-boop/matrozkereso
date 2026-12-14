import { describe, expect, it } from "vitest"
import { trialStats, type TrialInput, type TrialInvitation } from "./trial-stats"

const now = new Date("2027-02-22T16:30:00Z")
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()

const boat = { id: "hajo-1", user_id: "kapitany", name: "Szellő" }
const member = (user_id: string, boat_id = "hajo-1") => ({ boat_id, user_id, accepted_at: daysAgo(30) })
const invitation = (email: string, sentDaysAgo: number, acceptedDaysAgo: number | null = null, status = "pending"): TrialInvitation =>
  ({ boat_id: "hajo-1", invitee_email: email, created_at: daysAgo(sentDaysAgo), accepted_at: acceptedDaysAgo === null ? null : daysAgo(acceptedDaysAgo), status })
const event = (id: string, createdDaysAgo: number, is_deleted = false) => ({ id, boat_id: "hajo-1", created_at: daysAgo(createdDaysAgo), is_deleted })
const input = (part: Partial<TrialInput> = {}): TrialInput => ({
  boats: [boat],
  members: [member("anna"), member("bela")],
  invitations: [],
  linkJoins: [],
  events: [],
  attendees: [],
  ads: [],
  errors: [],
  feedback: [],
  ...part,
})

describe("trialStats", () => {
  it("has nothing to measure without invitations and events", () => {
    const [team] = trialStats(input(), now).teams
    expect(team).toMatchObject({ name: "Szellő", size: 3, invited: 0, accepted: 0, events: 0, errors: 0, feedback: 0 })
    expect(team.join).toEqual({ week: { part: 0, whole: 0 }, total: { part: 0, whole: 0 } })
    expect(team.answers).toEqual({ week: { part: 0, whole: 0 }, total: { part: 0, whole: 0 } })
  })

  it("leaves out a boat with one member, but counts its invitations", () => {
    // A kapitány saját tagsági sora nem számít külön embernek.
    const stats = trialStats(input({ members: [member("anna"), member("kapitany")], invitations: [invitation("a@x.hu", 10, 9), invitation("b@x.hu", 10)] }), now)
    expect(stats.teams).toEqual([])
    expect(stats.small).toEqual({ boats: 1, invited: 2, accepted: 1 })
    expect(trialStats(input({ members: [] }), now).small.boats).toBe(0)
  })

  it("splits the invitations whose week ran out this week from all of them", () => {
    const [team] = trialStats(input({
      invitations: [
        invitation("regi@x.hu", 20, 19, "accepted"),
        invitation("heten@x.hu", 9),
        invitation("heten-belepett@x.hu", 10, 8, "accepted"),
        invitation("friss@x.hu", 2, 1, "accepted"),
        invitation("visszavont@x.hu", 9, null, "cancelled"),
      ],
      linkJoins: [{ boat_id: "hajo-1" }, { boat_id: "masik" }],
    }), now).teams
    expect(team).toMatchObject({ invited: 4, accepted: 3, linkJoins: 1 })
    expect(team.join).toEqual({ week: { part: 1, whole: 2 }, total: { part: 2, whole: 3 } })
  })

  it("counts a person invited twice once, by the accepted invitation", () => {
    const [team] = trialStats(input({ invitations: [invitation("a@x.hu", 30, null, "expired"), invitation("A@x.hu", 10, 9, "accepted")] }), now).teams
    expect(team.invited).toBe(1)
    expect(team.join.total).toEqual({ part: 1, whole: 1 })
  })

  it("measures an unanswered event as missed, and only once its five days are over", () => {
    const [team] = trialStats(input({
      events: [event("uj", 1), event("heten", 6), event("regi", 20), event("torolt", 20, true)],
      attendees: [{ event_id: "regi", user_id: "anna", status: "confirmed", created_at: daysAgo(19) }],
    }), now).teams
    expect(team).toMatchObject({ events: 3, newEvents: 2 })
    expect(team.answers).toEqual({ week: { part: 0, whole: 2 }, total: { part: 1, whole: 4 } })
  })

  it("ties an error to the team only by an id of theirs, and feedback by its sender", () => {
    const stats = trialStats(input({
      ads: [{ id: "abcd1234-0000", boat_id: "hajo-1" }],
      errors: [
        { message: "Mentési hiba", detail: "boat hajo-1", page_path: null },
        { message: "Betöltési hiba", detail: null, page_path: "/hirdetes/regatta-abcd1234" },
        { message: "Máshol történt", detail: null, page_path: "/csapataim" },
      ],
      feedback: [{ user_id: "anna" }, { user_id: "kapitany" }, { user_id: "idegen" }, { user_id: null }],
    }), now)
    expect(stats.teams[0]).toMatchObject({ errors: 2, feedback: 2 })
    expect(stats.weekErrors).toBe(3)
  })
})
