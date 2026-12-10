import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { signUp, signInWithPassword, upsert, push } = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  upsert: vi.fn(),
  push: vi.fn(),
}))

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { signUp, signInWithPassword, signOut: vi.fn(), getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
    from: () => ({ upsert }),
  },
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))
// A naptáras dátumválasztó helyett egyszerű mező: itt az ellenőrzést próbáljuk, nem a naptárt.
vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) => (
    <input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}))

import { AuthGateModal } from "@/components/auth-gate-modal"

function fillRegistration(birthdate: string) {
  render(<AuthGateModal open onOpenChange={vi.fn()} initialView="register" />)
  fireEvent.change(screen.getByLabelText("Teljes név"), { target: { value: "Kiss Anna" } })
  fireEvent.change(screen.getByLabelText("E-mail cím"), { target: { value: "anna@example.hu" } })
  fireEvent.change(screen.getByLabelText("Jelszó"), { target: { value: "jelszo123" } })
  fireEvent.change(screen.getByLabelText("Telefonszám"), { target: { value: "+36 30 123 4567" } })
  fireEvent.change(screen.getByLabelText("Születési dátum"), { target: { value: birthdate } })
  fireEvent.click(screen.getByRole("checkbox"))
  fireEvent.click(screen.getByRole("button", { name: "Profil létrehozása" }))
}

beforeEach(() => {
  vi.clearAllMocks()
  upsert.mockResolvedValue({ error: null })
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})

describe("regisztráció", () => {
  it("18 év alatt nem enged regisztrálni", () => {
    fillRegistration(`${new Date().getFullYear() - 10}-01-01`)
    expect(screen.getByText(/csak 18 év felettiek/)).toBeInTheDocument()
    expect(signUp).not.toHaveBeenCalled()
  })

  it("foglalt e-mail-címnél szól, és nem ígér levelet", async () => {
    signUp.mockResolvedValue({ data: { user: { id: "u1", identities: [] }, session: null }, error: null })
    fillRegistration("1990-01-01")
    expect(await screen.findByText(/már van fiók/)).toBeInTheDocument()
    expect(screen.queryByText("Erősítsd meg az e-mail-címedet")).not.toBeInTheDocument()
  })

  it("új címnél a megerősítő levélre hívja fel a figyelmet", async () => {
    signUp.mockResolvedValue({ data: { user: { id: "u1", identities: [{}] }, session: null }, error: null })
    fillRegistration("1990-01-01")
    expect(await screen.findByText("Erősítsd meg az e-mail-címedet")).toBeInTheDocument()
    expect(signUp.mock.calls[0][0].options.emailRedirectTo).toContain("/auth/confirm?next=%2F")
  })
})

describe("bejelentkezés", () => {
  it("létrehozza a hiányzó profilt, de a meglévőt nem írja felül", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: { id: "u1", email: "anna@example.hu", email_confirmed_at: "2026-12-10", user_metadata: { full_name: "Kiss Anna" } } },
      error: null,
    })
    render(<AuthGateModal open onOpenChange={vi.fn()} initialView="login" />)
    fireEvent.change(screen.getByLabelText("Email cím"), { target: { value: "anna@example.hu" } })
    fireEvent.change(screen.getByLabelText("Jelszó"), { target: { value: "jelszo123" } })
    fireEvent.click(screen.getByRole("button", { name: "Bejelentkezés" }))
    await waitFor(() => expect(upsert).toHaveBeenCalled())
    expect(upsert.mock.calls[0][0]).toMatchObject({ id: "u1", full_name: "Kiss Anna" })
    expect(upsert.mock.calls[0][1]).toEqual({ onConflict: "id", ignoreDuplicates: true })
  })

  it("a hibás jelszót magyarul jelzi", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null }, error: { code: "invalid_credentials", message: "Invalid login credentials" } })
    render(<AuthGateModal open onOpenChange={vi.fn()} initialView="login" />)
    fireEvent.change(screen.getByLabelText("Email cím"), { target: { value: "anna@example.hu" } })
    fireEvent.change(screen.getByLabelText("Jelszó"), { target: { value: "rossz" } })
    fireEvent.click(screen.getByRole("button", { name: "Bejelentkezés" }))
    expect(await screen.findByText("Hibás e-mail-cím vagy jelszó.")).toBeInTheDocument()
  })
})
