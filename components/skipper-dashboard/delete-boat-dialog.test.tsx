import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "token" } } }) } } }))

import { DeleteBoatDialog, describeBelongings, isBoatNameTyped } from "./delete-boat-dialog"

const boat = { id: "hajo", name: "Nagy Szél" }
const reply = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response
const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock)
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => {
  cleanup()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("hajó törlése", () => {
  it("compares the typed name without case and extra spaces", () => {
    expect(isBoatNameTyped(" nagy  szél ", "Nagy Szél")).toBe(true)
    expect(isBoatNameTyped("Nagy Szel", "Nagy Szél")).toBe(false)
    expect(isBoatNameTyped(" ", " ")).toBe(false)
  })

  it("lists only what the boat has", () => {
    expect(describeBelongings({ members: 2, events: 0, listings: 1, applications: 3 })).toEqual(["a csapatod: 2 tag", "1 aktív hirdetés", "3 jelentkezés"])
    expect(describeBelongings(null)).toHaveLength(4)
  })

  it("deletes only after the name is typed", async () => {
    fetchMock.mockResolvedValueOnce(reply({ members: 1, events: 1, listings: 0, applications: 0 })).mockResolvedValueOnce(reply({ ok: true }))
    const onDeleted = vi.fn()
    render(<DeleteBoatDialog boat={boat} onDeleted={onDeleted} onClose={vi.fn()} />)
    await screen.findByText("1 közelgő esemény")
    const button = screen.getByRole("button", { name: "Hajó törlése" }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "nagy szél" } })
    fireEvent.click(button)
    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce())
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: "POST", body: JSON.stringify({ boatId: "hajo" }) })
  })

  it("keeps the dialog open with the server's message when it fails", async () => {
    fetchMock.mockResolvedValueOnce(reply({ error: "hiba" }, false)).mockResolvedValueOnce(reply({ error: "A hajót most nem sikerült törölni." }, false))
    const onDeleted = vi.fn()
    render(<DeleteBoatDialog boat={boat} onDeleted={onDeleted} onClose={vi.fn()} />)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Nagy Szél" } })
    fireEvent.click(screen.getByRole("button", { name: "Hajó törlése" }))
    expect((await screen.findByRole("alert")).textContent).toBe("A hajót most nem sikerült törölni.")
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
