import { beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("next/server", () => ({ after: vi.fn() }))

import { findListingNews, type ApplicationRow, type ChangedAd } from "./listing-letters"
import { renderListingChange, type ListingChange } from "./listing-mail"
import { readApplicationToken } from "./mail-links"

const ad: ChangedAd = {
  id: "f08f7baf-1c2d-4e5f-8a9b-0c1d2e3f4a5b", user_id: "kapitany", boat_id: "sirocco", event_id: "evadnyito", title: "Balatoni Évadnyitó", commitment: "egy-verseny",
  start_date: "2027-05-09", end_date: null, location: "Balatonfüred", is_active: true, is_deleted: false, deletion_reason: null, cancelled_at: null, boat: { name: "Sirocco", is_deleted: false },
}
const application: ApplicationRow = { id: "0b6f8f2e-3c1d-4a5b-9e7f-1a2b3c4d5e6f", ad_id: ad.id, user_id: "vera", status: "pending", known_facts: { start_date: "2027-05-08", end_date: null, location: "Balatonfüred" } }
const TODAY = "2027-04-20"
const find = (changes: { ad?: Partial<ChangedAd>; application?: Partial<ApplicationRow>; told?: string[]; today?: string } = {}) =>
  findListingNews([{ ...ad, ...changes.ad }], [{ ...application, ...changes.application }], new Set(changes.told), changes.today ?? TODAY)

describe("findListingNews", () => {
  it("writes when the day or the place differs from what the applicant knows", () => {
    expect(find().letters[0].change).toEqual({
      applicationId: application.id, status: "pending", listing: { id: ad.id, title: "Balatoni Évadnyitó", commitment: "egy-verseny", boatName: "Sirocco" },
      before: { startDate: "2027-05-08", endDate: null, location: "Balatonfüred" }, now: { startDate: "2027-05-09", endDate: null, location: "Balatonfüred" },
    })
    expect(find({ ad: { start_date: "2027-05-08", location: "Tihany" } }).letters).toHaveLength(1)
  })

  it("stays silent when the captain put it back, or only tidied the text", () => {
    expect(find({ ad: { start_date: "2027-05-08" } })).toEqual({ letters: [], silent: [] })
    expect(find({ ad: { start_date: "2027-05-08", location: " Balatonfüred " } })).toEqual({ letters: [], silent: [] })
  })

  it("does not repeat what the team letter already says", () => {
    const result = find({ told: [`${ad.id}:vera`] })
    expect(result.letters).toEqual([])
    expect(result.silent[0].next).toEqual({ start_date: "2027-05-09", end_date: null, location: "Balatonfüred" })
  })

  it("does not write about the past", () => {
    expect(find({ today: "2027-05-10" }).letters).toEqual([])
    expect(find({ ad: { cancelled_at: "2027-05-10T08:00:00Z" }, today: "2027-05-10" }).letters).toEqual([])
  })

  it("writes about a closed listing only to those who were accepted", () => {
    expect(find({ ad: { is_active: false } }).letters).toEqual([])
    expect(find({ ad: { is_active: false }, application: { status: "accepted" } }).letters).toHaveLength(1)
  })

  it("tells once that the event is cancelled", () => {
    const cancelled = { cancelled_at: "2027-04-19T08:00:00Z", is_active: false, event_id: null }
    expect(find({ ad: cancelled }).letters[0].change.now).toBeNull()
    expect(find({ ad: cancelled }).letters[0].next).toEqual({ cancelled: true })
    expect(find({ ad: cancelled, application: { known_facts: { cancelled: true } } })).toEqual({ letters: [], silent: [] })
  })

  it("tells the applicants when the captain deleted the boat", () => {
    const gone = { cancelled_at: "2027-04-19T08:00:00Z", is_active: false, is_deleted: true, deletion_reason: "owner", boat: { name: "Sirocco", is_deleted: true } }
    expect(find({ ad: gone }).letters[0].change.now).toBeNull()
    expect(find({ ad: { ...gone, deletion_reason: "admin" } }).letters).toEqual([])
    expect(find({ ad: { ...gone, cancelled_at: null } }).letters).toEqual([])
    // Csak a hirdetést törölte, a hajó megvan: erről eddig sem írtunk.
    expect(find({ ad: { ...gone, boat: { name: "Sirocco", is_deleted: false } } }).letters).toEqual([])
  })

  it("skips deleted boats and unknown listings", () => {
    expect(find({ ad: { boat: { name: "Sirocco", is_deleted: true } } }).letters).toEqual([])
    expect(find({ application: { ad_id: "masik" } }).letters).toEqual([])
    expect(find({ application: { known_facts: null } }).letters).toEqual([])
  })
})

describe("letter about a changed listing", () => {
  const vera = { id: "vera", name: "Varga Vera" }
  const change = (overrides: Partial<ListingChange> = {}): ListingChange => ({ ...find().letters[0].change, ...overrides })

  beforeAll(() => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "proba")
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://www.matrozkereso.com")
  })

  it("shows the old and the new day, and lets the applicant step back", () => {
    const { subject, text, html } = renderListingChange(vera, change())
    expect(subject).toBe("Más napra került: Balatoni Évadnyitó")
    expect(text).toContain("Szia Vera!\n\nVáltozott egy hirdetés, amire jelentkeztél. A jelentkezésed továbbra is él.")
    expect(text).toContain("VÁLTOZOTT A NAP\nBalatoni Évadnyitó\nMájus 9., vasárnap\nKorábban: Május 8., szombat\nSirocco · Balatonfüred")
    expect(text).toContain("Megnézem: https://www.matrozkereso.com/hirdetes/balatoni-evadnyito-f08f7baf")
    const token = /\/jelentkezes\/([\w-]+)/.exec(text)?.[1] ?? ""
    expect(readApplicationToken(token)).toBe(application.id)
    expect(html).toContain('line-through">Május 8., szombat</span>')
  })

  it("names what changed", () => {
    const tihany = { startDate: "2027-05-08", endDate: null, location: "Tihany" }
    const place = renderListingChange(vera, change({ now: tihany }))
    expect(place.subject).toBe("Változott a helyszín: Balatoni Évadnyitó")
    expect(place.text).toContain("Tihany\nKorábban: Balatonfüred\nMájus 8., szombat · Sirocco")
    expect(renderListingChange(vera, change({ now: { ...tihany, startDate: "2027-05-09" } })).subject).toBe("Változott a nap és a helyszín: Balatoni Évadnyitó")
  })

  it("reassures those who were accepted", () => {
    expect(renderListingChange(vera, change({ status: "accepted" })).text).toContain("Változott egy alkalom, amire felvettek. A helyed továbbra is megvan.")
  })

  it("says when it is cancelled, and offers other places instead of a withdrawal", () => {
    const { subject, text } = renderListingChange(vera, change({ now: null }))
    expect(subject).toBe("Elmarad: Balatoni Évadnyitó")
    expect(text).toContain("Elmarad egy alkalom, amire jelentkeztél. Nincs vele teendőd.")
    expect(text).toContain("Május 8., szombat · Sirocco · Balatonfüred")
    expect(text).toContain("https://www.matrozkereso.com/bongeszes")
    expect(text).not.toContain("/jelentkezes/")
  })

  it("escapes what the captain typed", () => {
    const { html } = renderListingChange(vera, change({ listing: { ...change().listing, title: "<b>X</b>", boatName: "<i>Y</i>" }, now: { startDate: "2027-05-09", endDate: null, location: "<u>Z</u>" } }))
    expect(html).not.toMatch(/<b>X|<i>Y|<u>Z/)
  })
})
