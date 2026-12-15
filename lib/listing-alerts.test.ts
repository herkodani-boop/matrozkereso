import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/mailer", () => ({ sendMails: vi.fn() }))

import { findAlertLetters, renderListingAlert, type AlertAdRow, type AlertContext, type AlertRow } from "@/lib/listing-alerts"

const NOW = new Date("2027-04-20T16:30:00Z")
const DAY = 86_400_000
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString()

const alert = (patch: Partial<AlertRow> = {}): AlertRow => ({ id: "al1", user_id: "u1", posts: [], commitment: null, created_at: ago(10), last_sent_at: null, ...patch })
const ad = (patch: Partial<AlertAdRow> = {}): AlertAdRow => ({
  id: "a1", user_id: "cap", boat_id: "b1", title: "Évadnyitó", location: "Balatonfüred", date_text: null, start_date: "2027-05-08", end_date: null,
  commitment: "egy-verseny", positions: ["fordeck"], crew_needed: 2, experience_level: "kezdo", created_at: ago(2),
  boat: { name: "Szellő", type: "Bavaria 34", is_deleted: false }, ...patch,
})
const context = (patch: Partial<AlertContext> = {}): AlertContext => ({ levels: new Map([["u1", "kezdo"]]), applied: new Set(), teamBoats: new Set(), ...patch })

describe("findAlertLetters", () => {
  it("a feliratkozás óta feladott, illő hirdetés levelet kap", () => {
    const letters = findAlertLetters([alert()], [ad(), ad({ id: "old", created_at: ago(20) })], context(), NOW)
    expect(letters).toHaveLength(1)
    expect(letters[0].ads.map((row) => row.id)).toEqual(["a1"])
    expect(letters[0].alertIds).toEqual(["al1"])
  })

  it("hetente legfeljebb egy levél; fél nap ráhagyással", () => {
    expect(findAlertLetters([alert({ last_sent_at: ago(5) })], [ad()], context(), NOW)).toHaveLength(0)
    expect(findAlertLetters([alert({ last_sent_at: ago(6.6) })], [ad({ created_at: ago(1) })], context(), NOW)).toHaveLength(1)
  })

  it("az előző levél óta feladottak számítanak", () => {
    const letters = findAlertLetters([alert({ last_sent_at: ago(8) })], [ad({ id: "new", created_at: ago(3) }), ad({ id: "sent", created_at: ago(9) })], context(), NOW)
    expect(letters[0].ads.map((row) => row.id)).toEqual(["new"])
  })

  it("a saját, a megpályázott, a csapata hajójáé, a törölt hajóé és a lejárt nem kerül bele", () => {
    const ads = [
      ad({ id: "own", user_id: "u1" }),
      ad({ id: "applied" }),
      ad({ id: "team", boat_id: "b2" }),
      ad({ id: "deleted", boat: { name: "X", type: null, is_deleted: true } }),
      ad({ id: "past", start_date: "2027-04-01" }),
    ]
    const letters = findAlertLetters([alert()], ads, context({ applied: new Set(["u1:applied"]), teamBoats: new Set(["u1:b2"]) }), NOW)
    expect(letters).toHaveLength(0)
  })

  it("a letiltással érintett kapitány hirdetése nem kerül bele, egyik irányban sem", () => {
    const ads = [ad({ id: "blocked", user_id: "cap" }), ad({ id: "ok", user_id: "cap2" })]
    const letters = findAlertLetters([alert()], ads, context({ blocked: new Set(["u1:cap"]) }), NOW)
    expect(letters[0].ads.map((row) => row.id)).toEqual(["ok"])
  })

  it("a szint a profilból jön, nem illő szintnél nincs levél", () => {
    expect(findAlertLetters([alert()], [ad({ experience_level: "halado" })], context(), NOW)).toHaveLength(0)
    expect(findAlertLetters([alert()], [ad({ experience_level: "halado" })], context({ levels: new Map([["u1", "halado"]]) }), NOW)).toHaveLength(1)
  })

  it("több feliratkozásból egy levél, a hirdetés egyszer, elöl a legközelebbi", () => {
    const letters = findAlertLetters(
      [alert({ id: "al1", posts: ["fordeck"] }), alert({ id: "al2", commitment: "egy-verseny" })],
      [ad({ id: "late", start_date: "2027-07-01" }), ad({ id: "soon", start_date: "2027-05-01" })],
      context(),
      NOW,
    )
    expect(letters).toHaveLength(1)
    expect(letters[0].ads.map((row) => row.id)).toEqual(["soon", "late"])
    expect(letters[0].alertIds).toEqual(["al1", "al2"])
  })

  it("illő hirdetés nélkül nincs levél", () => {
    expect(findAlertLetters([alert({ posts: ["kormanyos"] })], [ad()], context(), NOW)).toHaveLength(0)
  })
})

describe("renderListingAlert", () => {
  it("tárgy, a hirdetés linkje, és a leiratkozás a fejlécben és a levél alján", () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY ??= "teszt-kulcs"
    const letter = renderListingAlert({ id: "11111111-1111-1111-1111-111111111111", name: "Fekete Lili" }, [ad(), ad({ id: "a2" })])
    expect(letter.subject).toBe("2 új szabad hely, ami neked illik")
    expect(letter.text).toContain("Évadnyitó")
    expect(letter.text).toContain("Leiratkozás:")
    expect(letter.text).toContain("?ki=szabad-hely")
    expect(letter.headers?.["List-Unsubscribe"]).toContain("kind=alerts")
    expect(letter.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click")
  })
})
