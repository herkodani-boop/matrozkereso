import { beforeAll, describe, expect, it, vi } from "vitest"
import type { AttendanceItem, AttendancePerson, MailEvent, MailItem } from "./team-digest"
import { renderAttendance, renderDigest } from "./team-mail"

const TODAY = "2027-05-06"
const captain = { id: "0b6f8f2e-3c1d-4a5b-9e7f-1a2b3c4d5e6f", name: "Herkó Dániel" }
const race: MailEvent = { id: "evadnyito", boatId: "sirocco", boatName: "Sirocco", title: "Balatoni Évadnyitó", type: "Verseny", startDate: "2027-05-08", endDate: null, meetingTime: "08:00:00", location: "Balatonfüred" }
const training: MailEvent = { ...race, id: "edzes", title: "Esti edzés", type: "Edzés", startDate: "2027-05-07", meetingTime: null }
const person = (name: string, overrides: Partial<AttendancePerson> = {}): AttendancePerson => ({ name, phone: "+36 30 123 4567", email: `${name.split(" ").at(-1)?.toLowerCase()}@pelda.hu`, left: false, ...overrides })
const item = (overrides: Partial<AttendanceItem> = {}): AttendanceItem => ({ event: race, out: [], back: [], going: 5, declined: 2, open: 1, ...overrides })
const mate = person("Kovács Máté")
const anna = person("Kiss Anna")

beforeAll(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "proba")
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://www.matrozkereso.com")
})

describe("urgent letter about attendance", () => {
  const subject = (items: AttendanceItem[]) => renderAttendance(captain, items, TODAY).subject

  it("says who, what and when in the subject, without inflecting names", () => {
    expect(subject([item({ out: [mate] })])).toBe("Kovács Máté mégsem tud jönni a szombati versenyre (Sirocco)")
    expect(subject([item({ back: [mate] })])).toBe("Kovács Máté mégis jön a szombati versenyre (Sirocco)")
    expect(subject([item({ event: training, out: [mate, anna] })])).toBe("2 ember mégsem tud jönni a holnapi edzésre (Sirocco)")
    expect(subject([item({ out: [mate], back: [anna] })])).toBe("Változott, ki jön a szombati versenyre (Sirocco)")
    expect(subject([item({ out: [mate] }), item({ event: training, out: [mate] })])).toBe("Kovács Máté 2 közeli eseményt lemondott (Sirocco)")
    expect(subject([item({ out: [mate] }), item({ event: training, out: [anna] })])).toBe("Változott, ki jön 2 közeli eseményre (Sirocco)")
  })

  it("gives the head count, the contact and the way to find a replacement", () => {
    const { text, html } = renderAttendance(captain, [item({ out: [mate] })], TODAY)
    expect(text).toContain("Kovács Máté korábban jelezte, hogy jön, de most lemondta.")
    expect(text).toContain("Most 5 fő jön, 2 nem, 1 még nem válaszolt.")
    expect(text).toContain("Kovács Máté: +36 30 123 4567, máté@pelda.hu")
    expect(html).toContain("tel:+36301234567")
    expect(html).toContain("/kapitany-dashboard?hirdetes-esemenyre=evadnyito")
  })

  it("does not offer a listing when someone is coming after all", () => {
    expect(renderAttendance(captain, [item({ back: [mate] })], TODAY).html).not.toContain("hirdetes-esemenyre")
  })

  it("says when someone left the team, and copes with a deleted account", () => {
    expect(renderAttendance(captain, [item({ out: [{ ...mate, left: true }] })], TODAY).text).toContain("Kovács Máté kilépett a csapatból, ezért nem jön.")
    const deleted = renderAttendance(captain, [item({ out: [person("Egy csapattag", { phone: null, email: null })], declined: 0, open: 0 })], TODAY)
    expect(deleted.text).toContain("Egy csapattag mégsem tud jönni.\nMost 5 fő jön.")
  })

  it("escapes names", () => {
    expect(renderAttendance(captain, [item({ out: [person("<b>X</b>")] })], TODAY).html).not.toContain("<b>X</b>")
  })
})

describe("evening letter with attendance", () => {
  const news: MailItem = { kind: "new", event: { ...race, id: "7d9c1a52-4f3e-4b8a-8c6d-9f0e1d2c3b4a", boatId: "nemere", boatName: "Nemere", title: "Pünkösdi regatta" } }

  it("names the only cancellation, and counts more", () => {
    expect(renderDigest(captain, [], [item({ out: [mate] })]).subject).toBe("Sirocco: Kovács Máté mégsem tud jönni (Balatoni Évadnyitó, május 8.)")
    expect(renderDigest(captain, [], [item({ back: [mate] })]).subject).toBe("Sirocco: Kovács Máté mégis jön (Balatoni Évadnyitó, május 8.)")
    expect(renderDigest(captain, [], [item({ out: [mate, anna] })]).subject).toBe("Sirocco: 2 lemondás")
    expect(renderDigest(captain, [], [item({ out: [mate], back: [anna] })]).subject).toBe("Sirocco: változott, ki jön")
  })

  it("puts the captain's own team and the other teams into one letter", () => {
    const { text } = renderDigest(captain, [news], [item({ out: [mate, anna] })])
    expect(text).toContain("2 lemondás érkezett a csapatodból. Ahol csapattag vagy: 1 új esemény.")
    expect(text).toContain("Kovács Máté és Kiss Anna mégsem tud jönni.")
    expect(text.indexOf("LEMONDÁS")).toBeLessThan(text.indexOf("Pünkösdi regatta"))
  })

  it("stays the same for those who have no such news", () => {
    expect(renderDigest(captain, [news]).text).toContain("A csapatodban: 1 új esemény.")
  })

  it("keeps a long list short", () => {
    const many = Array.from({ length: 11 }, (_, index) => item({ event: { ...race, id: String(index) }, out: [{ ...mate, left: true }] }))
    expect(renderDigest(captain, [], many).text).toContain("És még 3 eseménynél változott, ki jön.")
  })
})
