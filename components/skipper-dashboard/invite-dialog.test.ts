import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase", () => ({ supabase: {} }))

import { nameFromEmail, parseAddresses } from "./invite-dialog"
import { createInviteCode, readInviteCode, toLinkState } from "@/lib/invite-link"

describe("invite addresses", () => {
  it("accepts commas, semicolons, spaces and new lines, without duplicates", () => {
    expect(parseAddresses("anna@pelda.hu, Gergo@Pelda.hu;\nreka@pelda.hu  anna@pelda.hu")).toEqual({ addresses: ["anna@pelda.hu", "gergo@pelda.hu", "reka@pelda.hu"], invalid: [] })
  })

  it("reports what is not an address", () => {
    expect(parseAddresses("anna@pelda.hu gergo")).toEqual({ addresses: ["anna@pelda.hu"], invalid: ["gergo"] })
    expect(parseAddresses("  ")).toEqual({ addresses: [], invalid: [] })
  })

  it("guesses a readable name until the person joins", () => {
    expect(nameFromEmail("kiss.anna@pelda.hu")).toBe("Kiss Anna")
    expect(nameFromEmail("őri_béla@pelda.hu")).toBe("Őri Béla")
  })
})

describe("invite link", () => {
  it("creates long codes without ambiguous characters", () => {
    const code = createInviteCode()
    expect(code).toMatch(/^[a-zA-Z2-9]{12}$/)
    expect(code).not.toMatch(/[0O1lIioL]/)
    expect(readInviteCode(code)).toBe(code)
    expect(readInviteCode("../admin")).toBeNull()
  })

  it("is live until it expires or is turned off", () => {
    const now = Date.parse("2027-01-01T12:00:00Z")
    const row = { code: "abcdefghjkmn", expires_at: "2027-01-30T12:00:00Z", disabled_at: null }
    expect(toLinkState(null, now).state).toBe("none")
    expect(toLinkState(row, now)).toEqual({ state: "live", link: { code: row.code, expiresAt: row.expires_at } })
    expect(toLinkState({ ...row, expires_at: "2026-12-31T12:00:00Z" }, now).state).toBe("expired")
    expect(toLinkState({ ...row, disabled_at: "2026-12-31T12:00:00Z" }, now)).toEqual({ state: "disabled", link: null })
  })
})
