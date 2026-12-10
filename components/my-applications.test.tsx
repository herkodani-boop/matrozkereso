import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: vi.fn() } } }))
vi.mock("@/components/auth-provider", () => ({ useAuth: () => ({ user: null, status: "ready", session: null }) }))

import { WithdrawAccepted, type MyApplication } from "@/components/my-applications"

const application: MyApplication = {
  id: "a1",
  status: "accepted",
  createdAt: "2026-12-01T10:00:00Z",
  title: "Balatoni Évadnyitó",
  listingHref: "/hirdetes/balatoni-evadnyito-f08f7baf",
  adClosed: null,
  eventId: null,
  boatId: "b1",
  boatName: "Sirocco",
  location: "Balatonfüred",
  dateText: "2027. 05. 08.",
  startDate: "2027-05-08",
  endDate: null,
  roles: [],
  contact: null,
}

describe("WithdrawAccepted", () => {
  it("csak megerősítés után mondja le a részvételt", async () => {
    const onCancel = vi.fn().mockResolvedValue(undefined)
    render(<WithdrawAccepted application={application} onCancel={onCancel} />)

    fireEvent.click(screen.getByRole("button", { name: /Mégsem tudok menni/ }))
    expect(onCancel).not.toHaveBeenCalled()
    expect(screen.getByText(/A kapitánynak levélben szólunk/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Igen, lemondom" }))
    await waitFor(() => expect(onCancel).toHaveBeenCalledWith("a1"))
  })

  it("hibánál megmondja, mi történt, és újra lehet próbálni", async () => {
    const onCancel = vi.fn().mockRejectedValue(new Error("A jelentkezés állapota időközben megváltozott. Frissítsd az oldalt."))
    render(<WithdrawAccepted application={application} onCancel={onCancel} />)
    fireEvent.click(screen.getByRole("button", { name: /Mégsem tudok menni/ }))
    fireEvent.click(screen.getByRole("button", { name: "Igen, lemondom" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("időközben megváltozott")
    expect(screen.getByRole("button", { name: "Igen, lemondom" })).toBeEnabled()
  })
})
