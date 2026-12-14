import { StrictMode } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import type { User } from "@supabase/supabase-js"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth } = vi.hoisted(() => ({
  auth: { getUser: vi.fn(), updateUser: vi.fn(), refreshSession: vi.fn(), verifyOtp: vi.fn() },
}))
vi.mock("@/lib/supabase", () => ({ supabase: { auth } }))

import { EmailChange } from "./email-change"
import { EmailChangeConfirm } from "./email-change-confirm"

function user(fields: Partial<User> & Record<string, unknown> = {}) {
  return { id: "u1", email: "regi@pelda.hu", app_metadata: { provider: "email" }, ...fields } as User
}

beforeEach(() => {
  vi.resetAllMocks()
  auth.getUser.mockResolvedValue({ data: { user: null } })
})

describe("E-mail-cím módosítása a Profilomban", () => {
  it("az új címre kéri a leveleket, és jelzi, hogy megerősítésre vár", async () => {
    auth.updateUser.mockResolvedValue({ data: { user: user({ new_email: "uj@pelda.hu" }) }, error: null })
    render(<EmailChange user={user()} />)

    fireEvent.change(screen.getByLabelText("Új e-mail-cím"), { target: { value: " Uj@Pelda.hu " } })
    fireEvent.click(screen.getByRole("button", { name: "Megerősítő levelek küldése" }))

    expect(await screen.findByText("Elküldtük a két levelet.")).toBeTruthy()
    expect(screen.getByText("uj@pelda.hu")).toBeTruthy()
    expect(auth.updateUser).toHaveBeenCalledWith(
      { email: "uj@pelda.hu" },
      { emailRedirectTo: `${window.location.origin}/auth/confirm?type=email_change` },
    )
  })

  it("a mostani címet nem küldi el", () => {
    render(<EmailChange user={user()} />)

    fireEvent.change(screen.getByLabelText("Új e-mail-cím"), { target: { value: "regi@pelda.hu" } })
    fireEvent.click(screen.getByRole("button", { name: "Megerősítő levelek küldése" }))

    expect(screen.getByRole("alert").textContent).toBe("Ez a mostani címed.")
    expect(auth.updateUser).not.toHaveBeenCalled()
  })

  it("a függő módosítás levelei újraküldhetők", async () => {
    auth.getUser.mockResolvedValue({ data: { user: user({ new_email: "uj@pelda.hu" }) } })
    auth.updateUser.mockResolvedValue({ data: { user: user({ new_email: "uj@pelda.hu" }) }, error: null })
    render(<EmailChange user={user()} />)

    fireEvent.click(await screen.findByRole("button", { name: "Levelek újraküldése" }))

    expect(await screen.findByText("Elküldtük a két levelet.")).toBeTruthy()
    expect(auth.updateUser.mock.calls[0][0]).toEqual({ email: "uj@pelda.hu" })
  })

  it("ha a címet máshol már megerősítették, frissíti a munkamenetet", async () => {
    auth.getUser.mockResolvedValue({ data: { user: user({ email: "uj@pelda.hu" }) } })
    render(<EmailChange user={user()} />)

    expect(await screen.findByText("uj@pelda.hu")).toBeTruthy()
    expect(auth.refreshSession).toHaveBeenCalled()
  })

  it("Google-fióknál megírja, hogy a Google-belépés megmarad", () => {
    render(<EmailChange user={user({ app_metadata: { provider: "google" } })} />)

    expect(screen.getByText(/A Google-belépés ezután is ugyanazzal a Google-fiókkal működik\./)).toBeTruthy()
  })
})

describe("a levél linkjének oldala", () => {
  it("újrafuttatott effektnél is egyszer váltja be a tokent", async () => {
    auth.verifyOtp.mockResolvedValue({ data: { session: null }, error: null })
    render(
      <StrictMode>
        <EmailChangeConfirm tokenHash="abc" />
      </StrictMode>,
    )

    expect(await screen.findByRole("heading", { name: "Még egy megerősítés van hátra" })).toBeTruthy()
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1)
  })
})
