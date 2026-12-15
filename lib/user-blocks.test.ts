import { describe, expect, it } from "vitest"
import type { SupabaseClient } from "@supabase/supabase-js"
import { blockUser, listBlocked } from "./user-blocks"

// Egyszerű hamis kliens: minden hívást feljegyez, a select a megadott sorokat adja.
function fakeClient(rows: Record<string, unknown[]>) {
  const calls: { table: string; op: string; filters: [string, string, unknown][]; value?: unknown }[] = []
  const client = {
    from(table: string) {
      const call: (typeof calls)[number] = { table, op: "select", filters: [] }
      calls.push(call)
      const chain: Record<string, unknown> = {
        select: () => chain,
        upsert: (value: unknown) => ((call.op = "upsert"), (call.value = value), chain),
        update: (value: unknown) => ((call.op = "update"), (call.value = value), chain),
        delete: () => ((call.op = "delete"), chain),
        eq: (column: string, value: unknown) => (call.filters.push(["eq", column, value]), chain),
        in: (column: string, value: unknown) => (call.filters.push(["in", column, value]), chain),
        order: () => chain,
        then: (resolve: (value: unknown) => unknown) => resolve({ data: rows[table] ?? [], error: null }),
      }
      return chain
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

describe("blockUser", () => {
  it("menti a letiltást, a letiltott függő jelentkezését elutasítja, a sajátját visszavonja", async () => {
    const { client, calls } = fakeClient({ ads: [{ id: "ad1" }] })
    await blockUser(client, "me", "other")
    expect(calls[0]).toMatchObject({ table: "user_blocks", op: "upsert", value: { blocker_id: "me", blocked_id: "other" } })
    const reject = calls.find((call) => call.table === "applications" && call.op === "update")
    expect(reject?.value).toEqual({ status: "rejected" })
    expect(reject?.filters).toEqual(expect.arrayContaining([["eq", "user_id", "other"], ["eq", "status", "pending"]]))
    const withdraw = calls.find((call) => call.table === "applications" && call.op === "delete")
    expect(withdraw?.filters).toEqual(expect.arrayContaining([["eq", "user_id", "me"], ["eq", "status", "pending"]]))
  })

  it("hirdetés nélkül a jelentkezésekhez nem nyúl", async () => {
    const { client, calls } = fakeClient({ ads: [] })
    await blockUser(client, "me", "other")
    expect(calls.some((call) => call.table === "applications")).toBe(false)
  })
})

describe("listBlocked", () => {
  it("névvel adja vissza, a törölt felhasználót is", async () => {
    const { client } = fakeClient({
      user_blocks: [{ blocked_id: "u1", created_at: "2026-12-15T10:00:00Z" }, { blocked_id: "u2", created_at: "2026-12-14T10:00:00Z" }],
      users: [{ id: "u1", full_name: " Nagy Béla ", avatar_url: null }],
    })
    expect(await listBlocked(client, "me")).toEqual([
      { id: "u1", name: "Nagy Béla", avatarUrl: null, blockedAt: "2026-12-15T10:00:00Z" },
      { id: "u2", name: "Törölt felhasználó", avatarUrl: null, blockedAt: "2026-12-14T10:00:00Z" },
    ])
  })
})
