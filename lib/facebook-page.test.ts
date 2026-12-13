import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { facebookConfig, facebookPostUrl, publishToFacebook } from "@/lib/facebook-page"

const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe("facebookConfig", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("names the missing variables", () => {
    vi.stubEnv("META_PAGE_TOKEN", "")
    vi.stubEnv("FB_PAGE_ID", "123")
    const config = facebookConfig()
    expect(config.ready).toBe(false)
    expect(!config.ready && config.reason).toMatch(/^Hiányzik a Vercelből: META_PAGE_TOKEN\./)
  })
})

describe("publishToFacebook", () => {
  beforeEach(() => {
    vi.stubEnv("META_PAGE_TOKEN", "oldal-token")
    vi.stubEnv("FB_PAGE_ID", "61597443181772")
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("posts text with a link to the page feed", async () => {
    const fetcher = reply(200, { id: "61597443181772_999" })
    expect(await publishToFacebook({ message: "Szia!", link: "https://www.matrozkereso.com" }, fetcher)).toBe("61597443181772_999")
    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    expect(url).toBe("https://graph.facebook.com/v27.0/61597443181772/feed")
    const body = init.body as URLSearchParams
    expect(Object.fromEntries(body)).toEqual({ access_token: "oldal-token", message: "Szia!", link: "https://www.matrozkereso.com" })
  })

  it("posts a photo with the link at the end of the caption", async () => {
    const fetcher = reply(200, { id: "555", post_id: "61597443181772_777" })
    expect(await publishToFacebook({ message: "Szia!", link: "https://x.hu/h", imageUrl: "https://x.hu/kep.jpg" }, fetcher)).toBe("61597443181772_777")
    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/61597443181772\/photos$/)
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({ access_token: "oldal-token", url: "https://x.hu/kep.jpg", caption: "Szia!\n\n👉 https://x.hu/h" })
  })

  it("explains an expired token in Hungarian", async () => {
    await expect(publishToFacebook({ message: "Szia!" }, reply(400, { error: { code: 190, message: "Error validating access token" } }))).rejects.toThrow("lejárt vagy érvénytelen az oldal tokenje")
  })

  it("refuses without configuration", async () => {
    vi.stubEnv("FB_PAGE_ID", "")
    await expect(publishToFacebook({ message: "Szia!" }, reply(200, {}))).rejects.toThrow(/FB_PAGE_ID/)
  })
})

describe("facebookPostUrl", () => {
  it("builds the post address", () => {
    expect(facebookPostUrl("61597443181772_999")).toBe("https://www.facebook.com/61597443181772/posts/999")
  })
})
