import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { confirmEmailChange, emailChangeErrorMessage, newEmailError } from "./email-change"

function client(verify: unknown, currentEmail: string | null = null) {
  const verifyOtp = vi.fn().mockResolvedValue(verify)
  const getUser = vi.fn().mockResolvedValue({ data: { user: currentEmail ? { email: currentEmail } : null } })
  return { supabase: { auth: { verifyOtp, getUser } } as unknown as SupabaseClient, verifyOtp, getUser }
}

describe("az új cím ellenőrzése", () => {
  it("üres, hibás és változatlan címet nem fogad el", () => {
    expect(newEmailError("regi@pelda.hu", "  ")).toBe("Add meg az új e-mail-címet.")
    expect(newEmailError("regi@pelda.hu", "uj@pelda")).toBe("Ez nem tűnik érvényes e-mail-címnek.")
    expect(newEmailError("regi@pelda.hu", " Regi@Pelda.hu ")).toBe("Ez a mostani címed.")
    expect(newEmailError("regi@pelda.hu", "uj@pelda.hu")).toBeNull()
  })

  it("foglalt címnél másikat kér", () => {
    expect(emailChangeErrorMessage({ code: "email_exists" })).toBe("Ezzel az e-mail-címmel már van fiók. Adj meg másikat.")
    expect(emailChangeErrorMessage({ message: "For security purposes, you can only request this after 42 seconds." })).toContain("42 másodperc")
  })
})

describe("a megerősítő link", () => {
  it("az első megerősítés után még a másikat várja", async () => {
    const { supabase, verifyOtp } = client({ data: { user: { msg: "Confirmation link accepted." }, session: null }, error: null })

    expect(await confirmEmailChange(supabase, "abc")).toEqual({ state: "half" })
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "abc", type: "email_change" })
  })

  it("a második után az új címet mutatja", async () => {
    const { supabase } = client({ data: { session: { user: { email: "uj@pelda.hu" } } }, error: null })

    expect(await confirmEmailChange(supabase, "abc")).toEqual({ state: "done", email: "uj@pelda.hu" })
  })

  it("elhasznált vagy lejárt linknél a mostani címet adja vissza", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    const { supabase } = client({ data: { session: null }, error: { code: "otp_expired" } }, "regi@pelda.hu")

    expect(await confirmEmailChange(supabase, "abc")).toEqual({ state: "invalid", email: "regi@pelda.hu" })
  })

  it("token nélkül nem hív ellenőrzést", async () => {
    const { supabase, verifyOtp } = client(null)

    expect(await confirmEmailChange(supabase, null)).toEqual({ state: "invalid", email: null })
    expect(verifyOtp).not.toHaveBeenCalled()
  })
})
