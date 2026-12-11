import { afterEach, describe, expect, it, vi } from "vitest"

// A tesztüzem a modul betöltésekor dől el, ezért minden esethez újra betöltjük.
async function testModeWith(env: { vercel?: string; server?: string; flag?: string }) {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", env.vercel)
  vi.stubEnv("VERCEL_ENV", env.server)
  vi.stubEnv("NEXT_PUBLIC_TEST_MODE", env.flag)
  return (await import("@/lib/test-mode")).isTestMode
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("isTestMode", () => {
  it("élesben soha nem kapcsol be, akkor sem, ha a beállítás true", async () => {
    expect(await testModeWith({ vercel: "production", flag: "true" })).toBe(false)
    expect(await testModeWith({ server: "production", flag: "true" })).toBe(false)
  })

  it("a teszten alapból bekapcsol, és false-szal kikapcsolható", async () => {
    expect(await testModeWith({ vercel: "preview" })).toBe(true)
    expect(await testModeWith({ vercel: "preview", flag: "true" })).toBe(true)
    expect(await testModeWith({ vercel: "preview", flag: "false" })).toBe(false)
  })

  it("helyben csak true-val kapcsol be", async () => {
    expect(await testModeWith({})).toBe(false)
    expect(await testModeWith({ flag: "false" })).toBe(false)
    expect(await testModeWith({ flag: "true" })).toBe(true)
  })
})
