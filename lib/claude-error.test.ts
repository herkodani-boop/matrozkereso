import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { claudeErrorCode, claudeWarning, isClaudeError, logClaudeError } from "@/lib/claude-error"

class FakeApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

describe("claudeErrorCode", () => {
  it("az API állapotkódját adja, időtúllépést és hálózati hibát felismer, mást nem", () => {
    expect(claudeErrorCode(new FakeApiError(402, "billing"))).toBe("402")
    expect(claudeErrorCode(Object.assign(new Error("Request timed out."), { name: "APIConnectionTimeoutError" }))).toBe("időtúllépés")
    expect(claudeErrorCode(new DOMException("The operation was aborted due to timeout", "TimeoutError"))).toBe("időtúllépés")
    expect(claudeErrorCode(Object.assign(new Error("Connection error."), { name: "APIConnectionError" }))).toBe("hálózat")
    expect(claudeErrorCode(new TypeError("undefined is not a function"))).toBeNull()
    expect(claudeErrorCode("szöveg")).toBeNull()
  })
})

describe("logClaudeError", () => {
  let testHour = 0
  const fetchMock = vi.fn(async () => new Response(null, { status: 201 }))

  beforeEach(() => {
    fetchMock.mockClear()
    vi.stubGlobal("fetch", fetchMock)
    vi.stubEnv("VERCEL", "1")
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proba.supabase.co/")
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "szolgalati-kulcs")
    vi.spyOn(console, "error").mockImplementation(() => {})
    // A korlátozás emlékszik az előző próbákra, ezért minden próba egy órával később indul.
    vi.useFakeTimers({ toFake: ["Date"] })
    testHour += 1
    vi.setSystemTime(new Date("2026-12-13T00:00:00Z").getTime() + testHour * 3_600_000)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const body = () => JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)

  it("a 402-t az app_errors táblába írja, a kereten elfogyás jelzésével", async () => {
    await logClaudeError("moderálás", new FakeApiError(402, '402 {"error":{"type":"billing_error"}}'))
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://proba.supabase.co/rest/v1/app_errors")
    expect(init.method).toBe("POST")
    expect(body()).toMatchObject({ source: "server", message: "Claude API hiba (402): moderálás – elfogyott a keret", detail: '402 {"error":{"type":"billing_error"}}' })
  })

  it("a régi, 400-as „credit balance” jelzést is kifogyott keretnek veszi", async () => {
    await logClaudeError("összefoglaló", new FakeApiError(400, "Your credit balance is too low to access the Anthropic API."))
    expect(body().message).toBe("Claude API hiba (400): összefoglaló – elfogyott a keret")
  })

  it("más hibánál nem állítja, hogy elfogyott a keret", async () => {
    await logClaudeError("ügyfélszolgálat", new FakeApiError(529, "overloaded"))
    expect(body().message).toBe("Claude API hiba (529): ügyfélszolgálat")
  })

  it("az ismétlődő hibát egy ideig nem írja újra, a másikat igen", async () => {
    await logClaudeError("moderálás", new FakeApiError(402, "billing"))
    await logClaudeError("moderálás", new FakeApiError(402, "billing"))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await logClaudeError("ügyfélszolgálat", new FakeApiError(402, "billing"))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    vi.setSystemTime(Date.now() + 11 * 60_000)
    await logClaudeError("moderálás", new FakeApiError(402, "billing"))
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("nem Claude-hibát nem naplóz Claude-hibaként", async () => {
    await logClaudeError("moderálás", new TypeError("programhiba"))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalledWith("moderálás hiba:", expect.any(TypeError))
  })

  it("a Vercelen kívül (helyi fejlesztés) nem ír az adatbázisba", async () => {
    vi.stubEnv("VERCEL", "")
    await logClaudeError("moderálás", new FakeApiError(402, "billing"))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("a naplózás hibája nem akasztja meg a hívót", async () => {
    fetchMock.mockRejectedValueOnce(new Error("hálózat"))
    await expect(logClaudeError("moderálás", new FakeApiError(402, "billing"))).resolves.toBeUndefined()
  })
})

describe("claudeWarning és isClaudeError", () => {
  it("kifogyott keretnél a Console-ba küld", () => {
    expect(claudeWarning([{ message: "Claude API hiba (402): moderálás – elfogyott a keret" }, { message: "másik hiba" }])).toBe(
      "Claude nem érhető el (402), valószínűleg elfogyott a keret – töltsd fel a Console-ban.",
    )
  })

  it("több hibakódot egyszer sorol fel, és a keret jelzése erősebb", () => {
    expect(
      claudeWarning([
        { message: "Claude API hiba (529): moderálás" },
        { message: "Claude API hiba (402): ügyfélszolgálat – elfogyott a keret" },
        { message: "Claude API hiba (529): összefoglaló" },
      ]),
    ).toBe("Claude nem érhető el (529, 402), valószínűleg elfogyott a keret – töltsd fel a Console-ban.")
  })

  it("más hibánál nem állítja, hogy a keret fogyott el", () => {
    expect(claudeWarning([{ message: "Claude API hiba (401): moderálás" }])).toBe(
      "Claude nem érhető el (401). Ha holnap is ismétlődik, nézd meg a Console-ban (kulcs, keret, leállás).",
    )
  })

  it("nincs figyelmeztetés Claude-hiba nélkül", () => {
    expect(claudeWarning([{ message: "Profil létrehozási hiba" }])).toBeNull()
    expect(claudeWarning([])).toBeNull()
    expect(isClaudeError("Claude API hiba (402): moderálás")).toBe(true)
    expect(isClaudeError("A Claude API hiba nem az elején áll")).toBe(false)
  })
})
