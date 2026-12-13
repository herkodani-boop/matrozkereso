import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import Anthropic from "@anthropic-ai/sdk"
import { plainText, redactForAi, writeJsonWithClaude, writeWithClaude } from "@/lib/ai-writer"

// Az SDK helyett egy kitalált kliens: a próba nem megy ki a hálózatra.
const { create } = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status: number
    constructor(status: number, message: string) {
      super(message)
      this.status = status
    }
  }
  class Anthropic {
    static APIError = APIError
    options: unknown
    beta = { messages: { create } }
    constructor(options: unknown) {
      this.options = options
    }
  }
  return { default: Anthropic, APIError }
})

describe("writeWithClaude", () => {
  beforeEach(() => {
    create.mockReset()
    vi.stubEnv("ANTHROPIC_API_KEY", "teszt-kulcs")
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("does nothing without an API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "")
    expect(await writeWithClaude({ system: "s", prompt: "p" })).toBeNull()
    expect(create).not.toHaveBeenCalled()
  })

  it("does not start a call that would not fit in the remaining time", async () => {
    expect(await writeWithClaude({ system: "s", prompt: "p", deadline: Date.now() + 10_000 })).toBeNull()
    expect(create).not.toHaveBeenCalled()
  })

  it("returns the text and the token counts, asking for low effort with the default fallback", async () => {
    create.mockResolvedValue({
      stop_reason: "end_turn",
      content: [{ type: "thinking", thinking: "" }, { type: "text", text: "**A hét röviden**\nNyugodt hét." }],
      usage: { input_tokens: 812, output_tokens: 95 },
    })
    expect(await writeWithClaude({ system: "rendszer", prompt: "kérdés" })).toEqual({ text: "A hét röviden\nNyugodt hét.", inputTokens: 812, outputTokens: 95 })
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      model: "claude-opus-5-5",
      fallbacks: "default",
      betas: ["server-side-fallback-2026-07-01"],
      output_config: { effort: "low" },
      system: "rendszer",
      messages: [{ role: "user", content: "kérdés" }],
    }))
  })

  it("gives up quietly on a refusal or an API error", async () => {
    create.mockResolvedValueOnce({ stop_reason: "refusal", content: [], usage: { input_tokens: 1, output_tokens: 0 } })
    expect(await writeWithClaude({ system: "s", prompt: "p" })).toBeNull()

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    create.mockRejectedValueOnce(new (Anthropic as unknown as { APIError: new (status: number, message: string) => Error }).APIError(529, "overloaded"))
    expect(await writeWithClaude({ system: "s", prompt: "p" })).toBeNull()
    expect(errorSpy).toHaveBeenCalledWith("Claude API hiba (529): összefoglaló", "overloaded")
    errorSpy.mockRestore()
  })
})

describe("writeJsonWithClaude", () => {
  beforeEach(() => {
    create.mockReset()
    vi.stubEnv("ANTHROPIC_API_KEY", "teszt-kulcs")
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const schema = { type: "object", properties: { drafts: { type: "array" } }, required: ["drafts"], additionalProperties: false }

  it("asks for the schema and returns the parsed answer", async () => {
    create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: '{"drafts":[{"text":"Szia"}]}' }], usage: { input_tokens: 900, output_tokens: 300 } })
    expect(await writeJsonWithClaude({ system: "s", prompt: "p", schema, where: "marketing" })).toEqual({ value: { drafts: [{ text: "Szia" }] }, inputTokens: 900, outputTokens: 300 })
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ model: "claude-opus-5-5", fallbacks: "default", output_config: { effort: "low", format: { type: "json_schema", schema } } }))
  })

  it("returns null without a key, on a cut-off answer, and logs API errors under its name", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "")
    expect(await writeJsonWithClaude({ system: "s", prompt: "p", schema, where: "marketing" })).toBeNull()
    vi.stubEnv("ANTHROPIC_API_KEY", "teszt-kulcs")
    create.mockResolvedValueOnce({ stop_reason: "max_tokens", content: [{ type: "text", text: '{"dra' }], usage: { input_tokens: 1, output_tokens: 1 } })
    expect(await writeJsonWithClaude({ system: "s", prompt: "p", schema, where: "marketing" })).toBeNull()
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    create.mockRejectedValueOnce(new (Anthropic as unknown as { APIError: new (status: number, message: string) => Error }).APIError(402, "billing"))
    expect(await writeJsonWithClaude({ system: "s", prompt: "p", schema, where: "marketing" })).toBeNull()
    expect(errorSpy).toHaveBeenCalledWith("Claude API hiba (402): marketing – elfogyott a keret", "billing")
    errorSpy.mockRestore()
  })
})

describe("redactForAi", () => {
  it("hides addresses, identifiers, tokens and phone numbers", () => {
    expect(redactForAi("anna.kiss@pelda.hu küldte, user 3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b, token eyJhbGciOi.eyJzdWIiOi.c2lnbmF0, tel +36 30 123 4567")).toBe(
      "[e-mail] küldte, user [azonosító], token [token], tel [szám]",
    )
  })

  it("keeps ordinary error text", () => {
    expect(redactForAi("TypeError: Cannot read properties of undefined (reading 'map') at /kapitany-dashboard")).toBe(
      "TypeError: Cannot read properties of undefined (reading 'map') at /kapitany-dashboard",
    )
  })
})

describe("plainText", () => {
  it("removes Markdown marks that would show up in the email", () => {
    expect(plainText("## Ami figyelmet kér\n* Kevés a hirdetés.\n\n\n**Javaslat:** írj a klubnak.")).toBe("Ami figyelmet kér\n– Kevés a hirdetés.\n\nJavaslat: írj a klubnak.")
  })
})
