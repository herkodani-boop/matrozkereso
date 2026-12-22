import { describe, expect, it } from "vitest"
import { toApplicantRecord, type ApplicantProfileRow, type ApplicationRow } from "@/lib/applicants"

const profile: ApplicantProfileRow = { id: "u1", full_name: "Simon Dávid", email: "david@pelda.hu", phone: "+36 30 555 0202", level: "halado", birthdate: "1995-09-20", avatar_url: null }
const application = (status: string | null): ApplicationRow => ({ id: "a1", user_id: "u1", status, message: " Szia! ", captain_contact_shared_at: null })

describe("amit a kapitány a jelentkezőről megkap", () => {
  it("elérhetőség csak elfogadott jelentkezésnél", () => {
    for (const status of ["pending", "rejected", null]) {
      expect(toApplicantRecord(application(status), profile)).toMatchObject({ name: "Simon Dávid", level: "halado", message: "Szia!", phone: null, email: null })
    }
    expect(toApplicantRecord(application("accepted"), profile)).toMatchObject({ phone: "+36 30 555 0202", email: "david@pelda.hu" })
  })

  it("a születési dátum helyett életkor megy ki", () => {
    const record = toApplicantRecord(application("accepted"), profile)
    expect(record.age).toBeGreaterThan(30)
    expect(JSON.stringify(record)).not.toContain("1995")
  })

  it("profil nélkül is ad sort", () => {
    expect(toApplicantRecord(application("accepted"), undefined)).toMatchObject({ id: "a1", name: null, age: null, phone: null, email: null })
  })
})
