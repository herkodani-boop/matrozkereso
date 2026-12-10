import { beforeEach, describe, expect, it, vi } from "vitest"

const { insert, existing } = vi.hoisted(() => ({ insert: vi.fn(), existing: vi.fn() }))
vi.mock("@/components/crew/crew-data", () => ({ authorizedFetch: vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }) }))
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { updateUser: vi.fn().mockResolvedValue({ error: null }) },
    from: () => ({ insert: () => ({ select: () => ({ single: insert }) }), select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: existing }) }) }) }),
  },
}))

import { authorizedFetch } from "@/components/crew/crew-data"
import { clearPendingApplication, readDraft, readPendingApplication, saveDraft, sendApplication } from "./application"

const DAY = 86_400_000

beforeEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
  window.localStorage.clear()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})

describe("félbehagyott jelentkezés", () => {
  it("egy hétig megmarad a böngészőben", () => {
    vi.useFakeTimers({ now: new Date("2027-04-01T10:00:00Z") })
    saveDraft("h1", { role: "mast", text: "Szia!" })
    expect(readDraft("h1")).toEqual({ role: "mast", text: "Szia!" })
    expect(readDraft("h2")).toBeNull()
    vi.setSystemTime(Date.now() + 8 * DAY)
    expect(readDraft("h1")).toBeNull()
  })

  it("a sérült adatot figyelmen kívül hagyja", () => {
    window.localStorage.setItem("jelentkezes:h1", "{rossz")
    expect(readDraft("h1")).toBeNull()
  })
})

describe("a regisztrációval megőrzött jelentkezés", () => {
  const user = (listingId: string, at = Date.now()) => ({ user_metadata: { pending_application: { listingId, message: "Szia!", at } } })

  it("egyszer használható fel, és egy hét után elavul", async () => {
    expect(readPendingApplication(user("h1"))).toEqual({ listingId: "h1", message: "Szia!" })
    expect(readPendingApplication(user("h1", Date.now() - 8 * DAY))).toBeNull()
    expect(readPendingApplication({ user_metadata: {} })).toBeNull()
    await clearPendingApplication("h1")
    // A lap memóriájában lévő fiókadat még a régi.
    expect(readPendingApplication(user("h1"))).toBeNull()
  })
})

describe("küldés", () => {
  it("értesíti a kapitányt, és törli a félbehagyott szöveget", async () => {
    insert.mockResolvedValue({ data: { id: "a1" }, error: null })
    saveDraft("h1", { role: "", text: "Szia!" })
    expect(await sendApplication("h1", "u1", "Szia!")).toBe("a1")
    expect(readDraft("h1")).toBeNull()
    await vi.waitFor(() => expect(authorizedFetch).toHaveBeenCalledWith("/api/applications/notify-captain", expect.anything()))
  })

  it("ha egy másik lapon már elment, azt adja vissza, második levél nélkül", async () => {
    insert.mockResolvedValue({ data: null, error: { code: "23505", message: "duplicate key" } })
    existing.mockResolvedValue({ data: { id: "a1" }, error: null })
    expect(await sendApplication("h1", "u1", null)).toBe("a1")
    expect(authorizedFetch).not.toHaveBeenCalled()
  })

  it("érthetően jelzi, ha már nem lehet jelentkezni", async () => {
    insert.mockResolvedValue({ data: null, error: { code: "42501", message: "new row violates row-level security policy" } })
    await expect(sendApplication("h1", "u1", null)).rejects.toThrow("Erre a hirdetésre már nem lehet jelentkezni.")
  })
})
