import { afterEach, describe, expect, it, vi } from "vitest"
import { escapeHtml, formatSender, getAppBaseUrl, getSafeImageUrl } from "@/lib/email-html"

describe("getAppBaseUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("élesben mindig a www-s cím, a beállítástól függetlenül", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production")
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://matrozkereso.com")
    expect(getAppBaseUrl()).toBe("https://www.matrozkereso.com")
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", undefined)
    vi.stubEnv("VERCEL_ENV", "production")
    expect(getAppBaseUrl()).toBe("https://www.matrozkereso.com")
  })

  it("a teszten a beállított cím, a végén perjel nélkül", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview")
    vi.stubEnv("VERCEL_ENV", "preview")
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://test.matrozkereso.com/")
    expect(getAppBaseUrl()).toBe("https://test.matrozkereso.com")
  })

  it("helyi vagy hiányzó címnél a www-s cím", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", undefined)
    vi.stubEnv("VERCEL_ENV", undefined)
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000")
    expect(getAppBaseUrl()).toBe("https://www.matrozkereso.com")
    vi.stubEnv("NEXT_PUBLIC_APP_URL", undefined)
    expect(getAppBaseUrl()).toBe("https://www.matrozkereso.com")
  })
})

describe("escapeHtml", () => {
  it("escapes HTML-significant characters", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'quote'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;quote&#39;",
    )
  })

  it("leaves plain text untouched", () => {
    expect(escapeHtml("Kis János")).toBe("Kis János")
  })
})

describe("getSafeImageUrl", () => {
  it("accepts http and https URLs", () => {
    expect(getSafeImageUrl("https://example.com/a.png")).toBe("https://example.com/a.png")
    expect(getSafeImageUrl("http://example.com/a.png")).toBe("http://example.com/a.png")
  })

  it("rejects non-http(s) protocols and invalid input", () => {
    expect(getSafeImageUrl("javascript:alert(1)")).toBeNull()
    expect(getSafeImageUrl("not a url")).toBeNull()
    expect(getSafeImageUrl(null)).toBeNull()
    expect(getSafeImageUrl(undefined)).toBeNull()
  })
})

describe("formatSender", () => {
  it("a kapitány nevéből kiveszi a címsort elrontó jeleket", () => {
    expect(formatSender('Kiss "Pisti" István <x@y.hu>, (Matrózkereső)', "no-reply@matrozkereso.com")).toBe(
      "Kiss Pisti István x y.hu (Matrózkereső) <no-reply@matrozkereso.com>",
    )
    expect(formatSender("  \n ", "no-reply@matrozkereso.com")).toBe("no-reply@matrozkereso.com")
  })
})
