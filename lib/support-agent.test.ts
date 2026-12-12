import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { SupabaseClient } from "@supabase/supabase-js"

// Az SDK helyett: a toolRunner a kapott eszközök közül meghívja a lekérdezőket és a submit_triage-et, ahogy Claude tenné.
const { toolRunner } = vi.hoisted(() => ({ toolRunner: vi.fn() }))
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status = 500
  }
  class Anthropic {
    static APIError = APIError
    beta = { messages: { toolRunner } }
  }
  return { default: Anthropic, APIError }
})

import { draftSupportReply, feedbackPrompt, supportTools, type Triage } from "@/lib/support-agent"

type Row = Record<string, unknown>
// Egyszerű Supabase-utánzat: táblánként a lekérdezések eredménye, és a módosítások naplója.
function fakeClient(tables: Record<string, { one?: Row | null; rows?: Row[] }>) {
  const writes: { table: string; op: string; payload: unknown; filters: [string, unknown][] }[] = []
  const client = {
    from(table: string) {
      const filters: [string, unknown][] = []
      const result = () => ({ data: tables[table]?.rows ?? [], error: null, count: tables[table]?.rows?.length ?? 0 })
      const chain: Record<string, unknown> = {}
      for (const method of ["select", "neq", "in", "gte", "lte", "like", "order", "limit"]) chain[method] = () => chain
      chain.eq = (key: string, value: unknown) => {
        filters.push([key, value])
        return chain
      }
      chain.upsert = (payload: unknown) => {
        writes.push({ table, op: "upsert", payload, filters })
        return Promise.resolve({ error: null })
      }
      chain.update = (payload: unknown) => {
        writes.push({ table, op: "update", payload, filters })
        return chain
      }
      chain.maybeSingle = () => Promise.resolve({ data: tables[table]?.one ?? null, error: null })
      chain.single = () => Promise.resolve({ data: tables[table]?.one ?? null, error: null })
      chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve)
      return chain
    },
  }
  return { client: client as unknown as SupabaseClient, writes }
}

// Az eszközök típusai különböznek; a próbában egyformán hívjuk őket.
const runTool = (tools: ReturnType<typeof supportTools>, name: string, input: unknown) => (tools.find((tool) => tool.name === name)!.run as (input: unknown) => Promise<unknown>)(input)

const feedback = {
  id: "f1",
  message: "Nem tudok hirdetést feladni, mindig hibát ír.",
  page_path: "/kapitany-dashboard",
  user_id: "u1",
  user_email: "anna.kiss@pelda.hu",
  created_at: "2026-12-12T19:30:00Z",
}

describe("feedbackPrompt", () => {
  it("passes the message as data, with the page and whether we can answer, but not the address", () => {
    const prompt = feedbackPrompt(feedback)
    expect(prompt).toContain("Oldal: /kapitany-dashboard")
    expect(prompt).toContain("E-mailben válaszolhatunk neki: igen")
    expect(prompt).toContain('"""\nNem tudok hirdetést feladni, mindig hibát ír.\n"""')
    expect(prompt).not.toContain("pelda.hu")
  })
})

describe("supportTools", () => {
  it("summarises the account without any personal detail", async () => {
    const { client } = fakeClient({
      users: { one: { role: "skipper", level: null, phone: null, birthdate: "1990-01-01", created_at: "2026-12-11T10:00:00Z", is_banned: false } },
      boats: { rows: [{ type: "70-es cirkáló", harbor: "Balatonfüred", max_crew_size: 8 }] },
      boat_team_members: { rows: [] },
      ads: { rows: [{ is_active: true, cancelled_at: null }, { is_active: false, cancelled_at: "2026-12-12" }] },
      applications: { rows: [] },
    })
    const calls: { tool: string; input: unknown }[] = []
    const result = JSON.parse(String(await runTool(supportTools(client, feedback, calls, () => {}), "account_summary", {})))
    expect(result).toEqual({
      bejelentkezve: true,
      szerep: "kapitány",
      regisztralt: "2026-12-11",
      tiltva: false,
      hianyzo_profiladat: ["telefonszám"],
      hajok: [{ tipus: "70-es cirkáló", kikoto: "Balatonfüred", max_letszam: 8 }],
      csapattagsag: {},
      hirdetesek: { aktiv: 1, osszes: 2 },
      jelentkezesek: {},
    })
    expect(JSON.stringify(result)).not.toContain("1990")
    expect(calls).toEqual([{ tool: "account_summary", input: {} }])
  })

  it("hands over the triage, with an empty reply meaning none", async () => {
    const { client } = fakeClient({})
    const submitted: Triage[] = []
    const tools = supportTools(client, feedback, [], (triage) => submitted.push(triage))
    expect(await runTool(tools, "submit_triage", { category: "spam", urgent: false, summary: " Reklám. ", operator_note: "Nincs teendő.", reply: "  " })).toBe("Rögzítve. Ezzel kész vagy.")
    expect(submitted).toEqual([{ category: "spam", urgent: false, summary: "Reklám.", operatorNote: "Nincs teendő.", reply: null }])
  })
})

describe("draftSupportReply", () => {
  beforeEach(() => {
    toolRunner.mockReset()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("opens a ticket but leaves it waiting when there is no API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "")
    const { client, writes } = fakeClient({ test_feedback: { one: feedback }, support_tickets: { one: { id: 7, status: "new", attempts: 0 } } })
    expect(await draftSupportReply(client, "f1")).toBe("no-key")
    expect(writes).toEqual([{ table: "support_tickets", op: "upsert", payload: { feedback_id: "f1" }, filters: [] }])
    expect(toolRunner).not.toHaveBeenCalled()
  })

  it("lets Claude look things up, then saves the draft for approval", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "teszt-kulcs")
    let errorsSeen = ""
    toolRunner.mockImplementation((params: { tools: { name: string; run: (input: unknown) => Promise<unknown> }[] }) => ({
      async *[Symbol.asyncIterator]() {
        const tool = (name: string) => params.tools.find((item) => item.name === name)!
        errorsSeen = String(await tool("recent_errors").run({ page: "/kapitany-dashboard", hours: 2 }))
        yield { stop_reason: "tool_use", usage: { input_tokens: 3000, output_tokens: 120 } }
        await tool("submit_triage").run({ category: "hiba", urgent: false, summary: "A hirdetés mentése hibára fut.", operator_note: "Nézd meg az ads beszúrást.", reply: "Szia!\nKöszönjük, utánanézünk.\nÜdv:\nA Matrózkereső csapata" })
        yield { stop_reason: "end_turn", usage: { input_tokens: 3400, output_tokens: 260 } }
      },
    }))
    const { client, writes } = fakeClient({
      test_feedback: { one: feedback },
      support_tickets: { one: { id: 7, status: "new", attempts: 0 } },
      app_errors: { rows: [{ source: "server", message: "insert failed for anna.kiss@pelda.hu", page_path: "/kapitany-dashboard", created_at: "2026-12-12T19:29:00Z" }] },
    })

    expect(await draftSupportReply(client, "f1", { deadline: Date.now() + 60_000 })).toBe("draft")
    // A hibaüzenetben lévő e-mail-cím nem jut el Claude-hoz.
    expect(errorsSeen).toContain('"uzenet":"insert failed for [e-mail]"')
    const saved = writes.filter((write) => write.op === "update").map((write) => write.payload as Record<string, unknown>)
    expect(saved[0]).toEqual({ attempts: 1 })
    expect(saved[1]).toMatchObject({
      status: "draft",
      category: "hiba",
      urgent: false,
      summary: "A hirdetés mentése hibára fut.",
      draft_reply: "Szia!\nKöszönjük, utánanézünk.\nÜdv:\nA Matrózkereső csapata",
      agent_log: { inputTokens: 6400, outputTokens: 380, calls: [{ tool: "recent_errors", input: { page: "/kapitany-dashboard", hours: 2 } }, { tool: "submit_triage", input: { category: "hiba", urgent: false } }] },
    })
    const request = toolRunner.mock.calls[0][0] as { model: string; output_config: unknown; fallbacks: unknown; system: string }
    expect(request).toMatchObject({ model: "claude-opus-5-5", output_config: { effort: "low" }, fallbacks: "default" })
    expect(request.system).toContain("Hogyan hívom meg az egész csapatomat?")
  })

  it("does not touch a ticket that already has a draft or a decision", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "teszt-kulcs")
    const { client, writes } = fakeClient({ test_feedback: { one: feedback }, support_tickets: { one: { id: 7, status: "sent", attempts: 1 } } })
    expect(await draftSupportReply(client, "f1")).toBe("sent")
    expect(writes.filter((write) => write.op === "update")).toEqual([])
  })
})
