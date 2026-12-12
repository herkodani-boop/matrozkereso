import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { budapestDateKey, budapestHour, daysBetween, eventNote, eventTypeLabel, formatEventDays, formatMeetingTime, givenName, mapUrl, placeName } from "./event-format"
import { createAnswerToken, createSettingsToken, readAnswerToken, readSettingsToken } from "./mail-links"

describe("event formatting", () => {
  it("writes days the Hungarian way", () => {
    expect(formatEventDays("2027-05-08", null)).toBe("május 8., szombat")
    expect(formatEventDays("2027-06-05", "2027-06-06")).toBe("június 5–6., szombat–vasárnap")
    expect(formatEventDays("2027-07-30", "2027-08-02")).toBe("július 30. – augusztus 2.")
  })

  it("uses the Hungarian calendar day, not the server's", () => {
    expect(budapestDateKey(new Date("2027-05-07T22:30:00Z"))).toBe("2027-05-08")
    expect(budapestHour(new Date("2027-05-07T22:30:00Z"))).toBe(0)
    expect(budapestHour(new Date("2026-12-10T16:00:00Z"))).toBe(17)
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2)
  })

  it("shortens the meeting time and hides empty values", () => {
    expect(formatMeetingTime("08:00:00")).toBe("8:00")
    expect(formatMeetingTime("17:45")).toBe("17:45")
    expect(formatMeetingTime(null)).toBeNull()
    expect(eventTypeLabel("Egyéb")).toBeNull()
    expect(eventTypeLabel("Verseny")).toBe("Verseny")
    expect(eventNote("Nincs megjegyzés.")).toBe("")
    expect(eventNote(" Hozz mellényt. ")).toBe("Hozz mellényt.")
  })

  it("a helyszínt nagy kezdőbetűvel menti, a változatlan régit viszont nem írja át", () => {
    // 2026-12-12: élesen egy hirdetés „balatonalmádi” helyszínnel került be.
    expect(placeName("  balatonalmádi ")).toBe("Balatonalmádi")
    expect(placeName("őrs")).toBe("Őrs")
    expect(placeName("BYC kikötő")).toBe("BYC kikötő")
    expect(placeName("tihany", "balatonalmádi")).toBe("Tihany")
    // A régi, kisbetűs helyszín változatlanul marad, hogy ne számítson változásnak; a javítása viszont megmarad.
    expect(placeName("balatonalmádi", "balatonalmádi")).toBe("balatonalmádi")
    expect(placeName("Balatonalmádi", "balatonalmádi")).toBe("Balatonalmádi")
    expect(placeName("balatonalmádi", "Balatonalmádi")).toBe("Balatonalmádi")
  })

  it("builds a map link and finds the given name", () => {
    expect(mapUrl("Balatonfüred, Déli kikötő")).toBe("https://www.google.com/maps/search/?api=1&query=Balatonf%C3%BCred%2C%20D%C3%A9li%20kik%C3%B6t%C5%91")
    expect(givenName("Kissné Nagy Éva")).toBe("Éva")
    expect(givenName("  ")).toBe("")
  })
})

describe("mail links", () => {
  const user = "0b7c1f0e-52a4-4f5e-9d53-0c5f2f1f7a11"
  const event = "9a1d3c52-7a3b-4d8f-8f0e-3f6b1f2a4c77"

  beforeEach(() => vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "proba-titok"))
  afterEach(() => vi.unstubAllEnvs())

  it("reads back who may answer which event until the day after", () => {
    const token = createAnswerToken(user, event, "2027-05-08")
    expect(readAnswerToken(token, Date.parse("2027-05-09T20:00:00Z"))).toEqual({ userId: user, eventId: event, expired: false })
    expect(readAnswerToken(token, Date.parse("2027-05-10T01:00:00Z"))?.expired).toBe(true)
  })

  it("rejects altered tokens, other kinds and other keys", () => {
    const token = createAnswerToken(user, event, "2027-05-08")
    const settings = createSettingsToken(user)
    expect(readSettingsToken(settings)).toBe(user)
    expect(readSettingsToken(token)).toBeNull()
    expect(readAnswerToken(settings)).toBeNull()
    expect(readAnswerToken(`${token.slice(0, 10)}${token[10] === "A" ? "B" : "A"}${token.slice(11)}`)).toBeNull()
    expect(readAnswerToken("../../etc/passwd")).toBeNull()
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "masik-titok")
    expect(readAnswerToken(token)).toBeNull()
  })
})
