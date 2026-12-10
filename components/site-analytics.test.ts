import { describe, expect, it, vi } from "vitest"

vi.mock("@vercel/analytics/next", () => ({ Analytics: () => null }))

import { cleanAnalyticsUrl } from "./site-analytics"

describe("cleanAnalyticsUrl", () => {
  it("never passes on tokens from the query or from personal links", () => {
    expect(cleanAnalyticsUrl("https://x.hu/auth/confirm?token_hash=abc#x")).toBe("https://x.hu/auth/confirm")
    expect(cleanAnalyticsUrl("https://x.hu/valasz/AbC_12-3?v=megyek")).toBe("https://x.hu/valasz")
    expect(cleanAnalyticsUrl("https://x.hu/jelentkezes/AbC_12-3")).toBe("https://x.hu/jelentkezes")
    expect(cleanAnalyticsUrl("https://x.hu/hirdetes/balatoni-evadnyito-f08f7baf?jelentkezem=1")).toBe("https://x.hu/hirdetes/balatoni-evadnyito-f08f7baf")
    expect(cleanAnalyticsUrl("https://x.hu/csatlakozas/abcdefghjkmn")).toBe("https://x.hu/csatlakozas")
    expect(cleanAnalyticsUrl("https://x.hu/csapataim?hajo=1")).toBe("https://x.hu/csapataim")
  })
})
