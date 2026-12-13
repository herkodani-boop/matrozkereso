import Anthropic from "@anthropic-ai/sdk"
import { logClaudeError } from "@/lib/claude-error"

// Rövid magyar szövegek az üzemeltetőnek (esti jelentés, heti jelentés) Claude-dal. Ha nincs ANTHROPIC_API_KEY
// (például a teszten), kevés az idő, vagy a hívás nem sikerül, null az eredmény: a jelentés MI nélkül is kimegy.
// Személyes adat nem mehet át: a hívó csak összesített számokat és kitakarított hibaüzeneteket ad (redactForAi).

const MODEL = "claude-opus-5-5"
// A napi futás 60 másodperces keretén belül maradjon: a hívás legfeljebb ennyi ideig tarthat, újrapróbálás nélkül.
const MAX_WAIT_MS = 25_000
// Ennyi idő kell még a hívás után a levélküldésre és a futás lezárására.
const RESERVE_MS = 8_000

export type AiText = { text: string; inputTokens: number; outputTokens: number }

export async function writeWithClaude({ system, prompt, deadline }: { system: string; prompt: string; deadline?: number }): Promise<AiText | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null
  const timeout = Math.min(MAX_WAIT_MS, (deadline ?? Number.POSITIVE_INFINITY) - Date.now() - RESERVE_MS)
  if (timeout < 5_000) return null

  const client = new Anthropic({ maxRetries: 0, timeout })
  try {
    // A „fallbacks” elutasításkor (biztonsági szűrő) ugyanazt a kérést egy másik modellen futtatja újra.
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: prompt }],
    })
    if (response.stop_reason === "refusal") return null
    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("\n")
      .trim()
    return text ? { text: plainText(text), inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens } : null
  } catch (error) {
    await logClaudeError("összefoglaló", error)
    return null
  }
}

export type AiJson<T> = { value: T; inputTokens: number; outputTokens: number }

// Mint a writeWithClaude, de a válasz a megadott JSON-sémát követi (strukturált kimenet). where: a hibanaplóba kerülő
// név. Kulcs nélkül, kevés időnél, elutasításnál vagy hibánál null.
export async function writeJsonWithClaude<T>({ system, prompt, schema, deadline, where, maxWaitMs = MAX_WAIT_MS }: { system: string; prompt: string; schema: Record<string, unknown>; deadline?: number; where: string; maxWaitMs?: number }): Promise<AiJson<T> | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null
  const timeout = Math.min(maxWaitMs, (deadline ?? Number.POSITIVE_INFINITY) - Date.now() - RESERVE_MS)
  if (timeout < 5_000) return null

  const client = new Anthropic({ maxRetries: 0, timeout })
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system,
      messages: [{ role: "user", content: prompt }],
    })
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return null
    const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("")
    return { value: JSON.parse(text) as T, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens }
  } catch (error) {
    await logClaudeError(where, error)
    return null
  }
}

// A levélbe sima szöveg kell: ha a válaszban mégis maradt Markdown-jelölés (csillag, kettőskereszt), kivesszük.
export function plainText(text: string) {
  return text
    .split("\n")
    .map((line) => line.replace(/^#{1,6}\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^\s*[*•]\s+/, "– "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

// Hibaüzenetekből a személyes vagy azonosító adatok kitakarása, mielőtt a szöveg Claude-hoz kerül.
export function redactForAi(text: string) {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[e-mail]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[azonosító]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token]")
    .replace(/(\+?\d[\d\s-]{7,}\d)/g, "[szám]")
}
