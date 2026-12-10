import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase", () => ({ supabase: {} }))

import { confirmationNextPath, profileFromMetadata } from "@/lib/profile"

const origin = "https://www.matrozkereso.com"
const next = (query: string) => confirmationNextPath(new URLSearchParams(query), origin)

describe("confirmationNextPath", () => {
  it("a levélsablon redirect paraméteréből veszi ki a célt", () => {
    const redirect = `${origin}/auth/confirm?next=${encodeURIComponent("/bongeszes?ad=123")}`
    expect(next(`token_hash=abc&redirect=${encodeURIComponent(redirect)}`)).toBe("/bongeszes?ad=123")
  })

  it("az alapértelmezett link next paraméterét is ismeri", () => {
    expect(next("code=abc&next=%2Fkapitany-dashboard")).toBe("/kapitany-dashboard")
    expect(next("code=abc")).toBe("/")
  })

  it("külső címre és a belépés oldalaira nem irányít", () => {
    expect(next(`next=${encodeURIComponent("https://example.com/")}`)).toBe("/")
    expect(next(`next=${encodeURIComponent("//example.com/x")}`)).toBe("/")
    expect(next(`redirect=${encodeURIComponent("https://example.com/auth/confirm?next=/profil")}`)).toBe("/")
    expect(next("next=%2Fauth%2Fconfirm")).toBe("/")
  })
})

describe("profileFromMetadata", () => {
  it("a regisztrációs adatokból állítja össze a profilt", () => {
    expect(profileFromMetadata({
      id: "1",
      email: "a@b.hu",
      user_metadata: { full_name: " Kiss Anna ", phone: "+36 30 123 4567", birthdate: "1990-01-01", role: "skipper", level: null },
    })).toEqual({ id: "1", email: "a@b.hu", full_name: "Kiss Anna", phone: "+36 30 123 4567", birthdate: "1990-01-01", role: "skipper", level: null })
  })

  it("ismeretlen szerepnél és hiányzó adatnál matrózt és üres mezőket ad", () => {
    expect(profileFromMetadata({ id: "1", email: "a@b.hu", user_metadata: { role: "admin" } })).toMatchObject({ role: "mancsaft", full_name: "", phone: null })
  })
})
