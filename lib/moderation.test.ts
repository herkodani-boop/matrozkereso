import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { SupabaseClient } from "@supabase/supabase-js"

const { create, sendMails } = vi.hoisted(() => ({ create: vi.fn(), sendMails: vi.fn(async (mails: unknown[]) => mails.map(() => true)) }))
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status = 500
  }
  class Anthropic {
    static APIError = APIError
    beta = { messages: { create } }
  }
  return { default: Anthropic, APIError }
})
vi.mock("@/lib/mailer", () => ({ sendMails }))

import { contentHash, moderate, parseVerdict, removeFlaggedImage, storagePath } from "@/lib/moderation"

type Row = Record<string, unknown>
// Supabase-utánzat: táblánként a lekérdezések válasza; a módosításokat és a tárhely-törlést naplózza.
function fakeClient(tables: Record<string, { one?: Row | null; rows?: Row[]; count?: number }>) {
  const writes: { table: string; op: string; payload?: unknown; filters: [string, unknown][] }[] = []
  const removed: { bucket: string; paths: string[] }[] = []
  const client = {
    from(table: string) {
      const filters: [string, unknown][] = []
      let op = "select"
      const chain: Record<string, unknown> = {}
      for (const method of ["select", "in", "gte", "lte", "not", "or", "is", "order", "limit"]) chain[method] = () => chain
      chain.eq = (key: string, value: unknown) => {
        filters.push([key, value])
        return chain
      }
      chain.update = (payload: unknown) => {
        op = "update"
        writes.push({ table, op, payload, filters })
        return chain
      }
      chain.insert = (payload: unknown) => {
        writes.push({ table, op: "insert", payload, filters })
        return Promise.resolve({ error: null })
      }
      chain.maybeSingle = () => Promise.resolve({ data: tables[table]?.one ?? null, error: null })
      chain.then = (resolve: (value: unknown) => unknown) =>
        Promise.resolve(op === "update" ? { data: tables[table]?.rows ?? [{ id: "x" }], error: null } : { data: tables[table]?.rows ?? [], count: tables[table]?.count ?? 0, error: null }).then(resolve)
      return chain
    },
    storage: {
      from: (bucket: string) => ({
        remove: async (paths: string[]) => {
          removed.push({ bucket, paths })
          return { error: null }
        },
      }),
    },
  }
  return { client: client as unknown as SupabaseClient, writes, removed }
}

const answer = (verdict: object) => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(verdict) }], usage: { input_tokens: 500, output_tokens: 40 } })
const STORAGE = "https://wrw.supabase.co/storage/v1/object/public"

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://wrw.supabase.co")
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe("helpers", () => {
  it("reads Claude's verdict and refuses anything malformed", () => {
    expect(parseVerdict('{"verdict":"flagged","categories":["csalas"],"reason":" Előre utalást kér. "}')).toEqual({ verdict: "flagged", categories: ["csalas"], reason: "Előre utalást kér." })
    expect(parseVerdict('{"verdict":"maybe"}')).toBeNull()
    expect(parseVerdict("nem json")).toBeNull()
  })

  it("finds the owner's own stored file behind a public address", () => {
    expect(storagePath(`${STORAGE}/boats/boats/u1-123.webp?v=2`, "boats", "u1")).toBe("boats/u1-123.webp")
    expect(storagePath(`${STORAGE}/avatars/avatars/u1-1%20kep.jpg`, "avatars", "u1")).toBe("avatars/u1-1 kep.jpg")
  })

  it("never points at someone else's file, whatever the address says", () => {
    for (const url of [
      `${STORAGE}/boats/boats/u2-123.webp`,
      `${STORAGE}/boats/boats/u1-x/../u2-123.webp`,
      `${STORAGE}/boats/boats/u1-x%2F..%2Fu2-123.webp`,
      `https://gonosz.hu/kep.jpg?x=/storage/v1/object/public/boats/boats/u1-123.webp`,
      `https://wrw.supabase.co.gonosz.hu/storage/v1/object/public/boats/boats/u1-123.webp`,
      `${STORAGE}/avatars/avatars/u1-123.webp`,
      "nem cím",
    ]) expect(storagePath(url, "boats", "u1"), url).toBeNull()
  })

  it("gives the same content the same fingerprint, and a change a new one", () => {
    const content = { ownerId: "u1", title: "Sirocco", text: "Hajó neve: Sirocco" }
    expect(contentHash("boat", content)).toBe(contentHash("boat", { ...content }))
    expect(contentHash("boat", content)).not.toBe(contentHash("boat", { ...content, text: "Hajó neve: Sirocco 2" }))
    expect(contentHash("boat", content)).not.toBe(contentHash("event", content))
  })
})

describe("moderate", () => {
  beforeEach(() => {
    create.mockReset()
    sendMails.mockClear()
    vi.stubEnv("ANTHROPIC_API_KEY", "teszt-kulcs")
  })

  it("does nothing without an API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "")
    const { client, writes } = fakeClient({})
    expect(await moderate(client, "listing", "a1")).toBe("no-key")
    expect(create).not.toHaveBeenCalled()
    expect(writes).toEqual([])
  })

  it("hides a suspicious listing until the operator decides, and tells both of them", async () => {
    create.mockResolvedValue(answer({ verdict: "flagged", categories: ["csalas"], reason: "Előre utalást kér a részvételért." }))
    const { client, writes } = fakeClient({
      ads: { one: { title: "Kékszalag", location: "Balatonfüred", captain_note: "Utald el előre a 50 ezret", user_id: "u1", is_deleted: false } },
      moderation_checks: { one: null, count: 1 },
      users: { one: { email: "kapitany@pelda.hu", full_name: "Kovács Bence" } },
    })

    expect(await moderate(client, "listing", "a1", { deadline: Date.now() + 60_000 })).toBe("flagged")
    expect(writes.find((write) => write.table === "ads")).toEqual({ table: "ads", op: "update", payload: { is_active: false }, filters: [["id", "a1"], ["is_active", true]] })
    expect(writes.find((write) => write.table === "moderation_checks")?.payload).toMatchObject({ kind: "listing", record_id: "a1", owner_id: "u1", verdict: "flagged", categories: ["csalas"], action: "held", status: "open" })
    const mails = sendMails.mock.calls[0][0] as { to: string; subject: string; text: string }[]
    expect(mails.map((mail) => mail.subject)).toEqual(["Moderálás: hirdetés – Kékszalag", "A hirdetésedet ellenőrizzük: Kékszalag"])
    expect(mails[1].to).toBe("kapitany@pelda.hu")
    expect(mails[1].text.startsWith("Szia Bence!")).toBe(true)
    // Claude csak a nyilvános szöveget kapja, a szerzőt nem.
    const request = create.mock.calls[0][0] as { messages: { content: string }[] }
    expect(request.messages[0].content).toContain("Kapitányi megjegyzés: Utald el előre a 50 ezret")
    expect(JSON.stringify(request)).not.toContain("pelda.hu")
  })

  it("removes an explicit boat photo with its original, and keeps a clean one", async () => {
    const image = `${STORAGE}/boats/boats/u1-1.webp`
    const original = `${STORAGE}/boats/boats/u1-1-original.jpg`
    create.mockResolvedValueOnce(answer({ verdict: "flagged", categories: ["szexualis"], reason: "Meztelen alak a képen." }))
    const flagged = fakeClient({
      boats: { one: { name: "Sirocco", image_url: image, original_image_url: original, user_id: "u1", is_deleted: false } },
      moderation_checks: { one: null, count: 1 },
      users: { one: { email: "kapitany@pelda.hu", full_name: "Kovács Bence" } },
    })
    expect(await moderate(flagged.client, "boat_image", "b1", { deadline: Date.now() + 60_000 })).toBe("flagged")
    expect(flagged.removed).toEqual([{ bucket: "boats", paths: ["boats/u1-1.webp", "boats/u1-1-original.jpg"] }])
    expect(flagged.writes.find((write) => write.table === "boats")?.payload).toEqual({ image_url: null, original_image_url: null })
    expect(flagged.writes.find((write) => write.table === "moderation_checks")?.payload).toMatchObject({ action: "image_removed", excerpt: image })
    const imageRequest = create.mock.calls[0][0] as { messages: { content: { type: string; source?: { url: string } }[] }[] }
    expect(imageRequest.messages[0].content[0]).toEqual({ type: "image", source: { type: "url", url: image } })

    create.mockResolvedValueOnce(answer({ verdict: "ok", categories: [], reason: "Hajó a vízen." }))
    const clean = fakeClient({ boats: { one: { name: "Sirocco", image_url: image, original_image_url: null, user_id: "u1", is_deleted: false } }, moderation_checks: { one: null } })
    expect(await moderate(clean.client, "boat_image", "b1", { deadline: Date.now() + 60_000 })).toBe("ok")
    expect(clean.removed).toEqual([])
    expect(clean.writes.find((write) => write.table === "moderation_checks")?.payload).toMatchObject({ verdict: "ok", action: "none", status: "approved" })
  })

  it("lets a race link through in a crew event, but still flags a phone number there", async () => {
    const notes = "Rendező: BYC\nVersenykiírás és részletek: https://hunsail.hu/versenyek/123\nHonlap: www.kekszalag.hu"
    create.mockResolvedValueOnce(answer({ verdict: "ok", categories: [], reason: "Versenyesemény." }))
    const event = fakeClient({ boat_events: { one: { title: "Kékszalag", location: "Balatonfüred", notes, is_deleted: false, boat: { user_id: "u1" } } }, moderation_checks: { one: null } })
    expect(await moderate(event.client, "event", "e1", { deadline: Date.now() + 60_000 })).toBe("ok")
    const request = create.mock.calls[0][0] as { messages: { content: string }[] }
    expect(request.messages[0].content).toContain("Versenykiírás és részletek: [link]")
    expect(request.messages[0].content).toContain("Honlap: [link]")
    expect(request.messages[0].content).not.toMatch(/hunsail|kekszalag\.hu/)
    expect(request.messages[0].content).toContain("csapaton belüli esemény")
    // Az admin oldalon az eredeti szöveg látszik, a linkkel együtt.
    expect(event.writes.find((write) => write.table === "moderation_checks")?.payload).toMatchObject({ kind: "event", verdict: "ok", excerpt: expect.stringContaining("https://hunsail.hu/versenyek/123") })

    create.mockResolvedValueOnce(answer({ verdict: "flagged", categories: ["elerhetoseg"], reason: "Telefonszám a megjegyzésben." }))
    const phone = fakeClient({ boat_events: { one: { title: "Edzés", location: "Füred", notes: "Hívj: +36 30 123 4567", is_deleted: false, boat: { user_id: "u1" } } }, moderation_checks: { one: null, count: 1 } })
    expect(await moderate(phone.client, "event", "e2", { deadline: Date.now() + 60_000 })).toBe("flagged")
    expect((create.mock.calls[1][0] as { messages: { content: string }[] }).messages[0].content).toContain("+36 30 123 4567")
  })

  it("keeps an external link in a public listing in front of Claude, and holds the listing if flagged", async () => {
    create.mockResolvedValue(answer({ verdict: "flagged", categories: ["elerhetoseg"], reason: "Külső link a hirdetésben." }))
    const { client, writes } = fakeClient({
      ads: { one: { title: "Túra", location: "Tihany", captain_note: "Részletek: https://pelda-oldal.hu/tura", user_id: "u1", is_deleted: false } },
      moderation_checks: { one: null, count: 1 },
      users: { one: { email: "kapitany@pelda.hu", full_name: "Kovács Bence" } },
    })
    expect(await moderate(client, "listing", "a2", { deadline: Date.now() + 60_000 })).toBe("flagged")
    const request = create.mock.calls[0][0] as { messages: { content: string }[] }
    expect(request.messages[0].content).toContain("https://pelda-oldal.hu/tura")
    expect(request.messages[0].content).not.toContain("[link]")
    expect(writes.find((write) => write.table === "moderation_checks")?.payload).toMatchObject({ kind: "listing", verdict: "flagged", categories: ["elerhetoseg"], action: "held" })
  })

  it("does not ask again about content it has already checked", async () => {
    const { client } = fakeClient({ users: { one: { full_name: "Kiss Anna", avatar_url: null, is_deleted: false } }, moderation_checks: { one: { id: 5 } } })
    expect(await moderate(client, "profile", "u2")).toBe("already-checked")
    expect(create).not.toHaveBeenCalled()
  })
})

describe("removeFlaggedImage", () => {
  beforeEach(() => {
    sendMails.mockClear()
  })

  it("deletes a picture the operator removes, and tells its owner", async () => {
    const avatar = `${STORAGE}/avatars/avatars/u2-5.jpg`
    const { client, writes, removed } = fakeClient({ users: { one: { full_name: "Kiss Anna", avatar_url: avatar, email: "anna@pelda.hu", is_deleted: false } } })
    expect(await removeFlaggedImage(client, "avatar", "u2", avatar)).toBe(true)
    expect(removed).toEqual([{ bucket: "avatars", paths: ["avatars/u2-5.jpg"] }])
    expect(writes.find((write) => write.table === "users")?.payload).toEqual({ avatar_url: null })
    const mails = sendMails.mock.calls[0][0] as { to: string; subject: string }[]
    expect(mails).toMatchObject([{ to: "anna@pelda.hu", subject: "A profilképedet töröltük" }])
  })

  it("leaves a picture alone that has been replaced since", async () => {
    const { client, writes, removed } = fakeClient({ users: { one: { full_name: "Kiss Anna", avatar_url: `${STORAGE}/avatars/avatars/u2-6.jpg`, is_deleted: false } } })
    expect(await removeFlaggedImage(client, "avatar", "u2", `${STORAGE}/avatars/avatars/u2-5.jpg`)).toBe(false)
    expect(removed).toEqual([])
    expect(writes).toEqual([])
    expect(sendMails).not.toHaveBeenCalled()
  })
})
