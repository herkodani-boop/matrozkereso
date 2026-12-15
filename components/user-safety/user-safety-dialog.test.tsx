import { describe, expect, it, vi, beforeEach } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

const authorizedFetch = vi.fn()
const forgetBrowseResults = vi.fn()
vi.mock("@/components/crew/crew-data", () => ({ authorizedFetch: (...args: unknown[]) => authorizedFetch(...args) }))
vi.mock("@/components/listing/browse-memory", () => ({ forgetBrowseResults: () => forgetBrowseResults() }))

import { UserSafetyDialog } from "./user-safety-dialog"

const target = { userId: "11111111-1111-4111-8111-111111111111", name: "Nagy Béla", context: "jelentkezes" as const, listingId: "ad1" }

describe("UserSafetyDialog", () => {
  beforeEach(() => {
    authorizedFetch.mockReset()
    forgetBrowseResults.mockReset()
  })

  it("ok nélkül nem küldhető bejelentés", () => {
    render(<UserSafetyDialog target={target} onClose={() => {}} />)
    expect(screen.getByRole("button", { name: "Bejelentés elküldése" })).toBeDisabled()
    expect(screen.getByText(/Egyikről sem kap értesítést/)).toBeInTheDocument()
  })

  it("a Csak letiltom letilt, elfelejti a Szabad helyek gyorstárát, és megmondja, hol oldható fel", async () => {
    authorizedFetch.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }))
    const onBlocked = vi.fn()
    render(<UserSafetyDialog target={target} onClose={() => {}} onBlocked={onBlocked} />)
    fireEvent.click(screen.getByRole("button", { name: "Csak letiltom" }))
    await waitFor(() => expect(screen.getByText(/Letiltottad: Nagy Béla/)).toBeInTheDocument())
    expect(authorizedFetch).toHaveBeenCalledWith("/api/users/block", expect.objectContaining({ body: JSON.stringify({ action: "block", userId: target.userId }) }))
    expect(onBlocked).toHaveBeenCalled()
    expect(forgetBrowseResults).toHaveBeenCalled()
    expect(screen.getByText(/Letiltott felhasználók között oldhatod fel/)).toBeInTheDocument()
  })

  it("a szerver hibaüzenetét mutatja", async () => {
    authorizedFetch.mockResolvedValue(new Response(JSON.stringify({ error: "Saját magadat nem tilthatod le." }), { status: 400 }))
    render(<UserSafetyDialog target={target} onClose={() => {}} />)
    fireEvent.click(screen.getByRole("button", { name: "Csak letiltom" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Saját magadat nem tilthatod le.")
  })
})
