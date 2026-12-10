import { describe, expect, it, vi } from "vitest"
import type { SupabaseClient } from "@supabase/supabase-js"
import { claimEmailQuota, DAILY_EMAIL_LIMIT, fitsDailyLimit } from "@/lib/email-quota"

function fakeClient(result: { data: { recipients: number }[] | null; error: unknown }) {
  const insert = vi.fn().mockResolvedValue({ error: null })
  const query = { select: () => query, eq: () => query, gte: () => Promise.resolve(result), insert }
  return { client: { from: () => query } as unknown as SupabaseClient, insert }
}

describe("napi levélkeret", () => {
  it("a címzetteket számolja, nem a leveleket", () => {
    expect(fitsDailyLimit([30, 20], DAILY_EMAIL_LIMIT - 50)).toBe(true)
    expect(fitsDailyLimit([30, 20], DAILY_EMAIL_LIMIT - 49)).toBe(false)
  })

  it("lefoglalja a keretet, ha belefér", async () => {
    const { client, insert } = fakeClient({ data: [{ recipients: 10 }], error: null })
    expect(await claimEmailQuota(client, "u1", "event-message", 12)).toBe(true)
    expect(insert).toHaveBeenCalledWith({ user_id: "u1", kind: "event-message", recipients: 12 })
  })

  it("nem foglal, ha a keret betelt", async () => {
    const { client, insert } = fakeClient({ data: [{ recipients: DAILY_EMAIL_LIMIT }], error: null })
    expect(await claimEmailQuota(client, "u1", "team-invitation")).toBe(false)
    expect(insert).not.toHaveBeenCalled()
  })

  it("ha a napló még nem létezik, nem akadályozza a küldést", async () => {
    const silence = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const { client } = fakeClient({ data: null, error: { code: "PGRST205" } })
    expect(await claimEmailQuota(client, "u1", "team-invitation")).toBe(true)
    silence.mockRestore()
  })
})
