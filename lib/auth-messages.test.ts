import { describe, expect, it } from "vitest"
import { authErrorMessage, isExistingAccount } from "@/lib/auth-messages"

describe("authErrorMessage", () => {
  it("a hibakód alapján magyar üzenetet ad", () => {
    expect(authErrorMessage({ code: "user_already_exists", message: "User already registered" })).toMatch(/már van fiók/)
    expect(authErrorMessage({ code: "weak_password", message: "Password should be..." })).toMatch(/túl gyenge/)
  })

  it("kód nélkül a szövegből ismeri fel a hibát", () => {
    expect(authErrorMessage(new Error("Invalid login credentials"))).toBe("Hibás e-mail-cím vagy jelszó.")
    expect(authErrorMessage(new TypeError("Failed to fetch"))).toMatch(/Nincs kapcsolat/)
  })

  it("megmondja, mennyit kell várni az újabb levélig", () => {
    const error = { code: "over_email_send_rate_limit", message: "For security purposes, you can only request this after 42 seconds." }
    expect(authErrorMessage(error)).toContain("42 másodperc")
  })

  it("ismeretlen hibánál a megadott szöveget adja, sosem az angolt", () => {
    expect(authErrorMessage({ message: "unexpected_failure" }, "Nem sikerült.")).toBe("Nem sikerült.")
    expect(authErrorMessage(null, "Nem sikerült.")).toBe("Nem sikerült.")
  })
})

describe("isExistingAccount", () => {
  it("az üres identities lista foglalt címet jelent", () => {
    expect(isExistingAccount({ identities: [] })).toBe(true)
    expect(isExistingAccount({ identities: [{}] })).toBe(false)
    expect(isExistingAccount({})).toBe(false)
    expect(isExistingAccount(null)).toBe(false)
  })
})
