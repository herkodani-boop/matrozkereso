import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { signUp, signInWithPassword, signInWithOAuth, upsert, push } = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
  upsert: vi.fn(),
  push: vi.fn(),
}))

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { signUp, signInWithPassword, signInWithOAuth, signOut: vi.fn(), getSession: vi.fn().mockResolvedValue({ data: { session: null } }) },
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
  it("korhatár nincs: 18 év alatt is enged regisztrálni, és az űrlap nem is említi", async () => {
    signUp.mockResolvedValue({ data: { user: { id: "u1", identities: [{ id: "i1" }], email_confirmed_at: null }, session: null }, error: null })
    fillRegistration(`${new Date().getFullYear() - 15}-01-01`)
    await waitFor(() => expect(signUp).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(/18 év/)).not.toBeInTheDocument()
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

describe("hirdetésfeladás: a napok", () => {
  const openListingForm = () => render(<AuthGateModal open onOpenChange={vi.fn()} mode="skipper" initialView="listing" />)
  const submit = () => fireEvent.click(screen.getByRole("button", { name: "Tovább az előnézethez" }))

  it("nem kér jelentkezői korlátot", () => {
    openListingForm()
    expect(screen.queryByText("Legfeljebb ennyi jelentkezőt fogadsz")).toBeNull()
    expect(screen.queryByRole("radio", { name: "Korlátlan" })).toBeNull()
  })

  it("egy eseményre alapból egynapos: üresen sem kéri az utolsó napot", () => {
    openListingForm()
    expect(screen.getByLabelText("Többnapos esemény")).not.toBeChecked()
    expect(screen.queryByLabelText("Utolsó nap")).toBeNull()

    submit()
    expect(screen.getByText("Kezdő nap megadása kötelező.")).toBeInTheDocument()
    expect(screen.queryByText(/utolsó nap/i)).toBeNull()
  })

  it("a „Többnapos esemény” hozza elő az utolsó napot, és akkor kötelező", () => {
    openListingForm()
    fireEvent.click(screen.getByLabelText("Többnapos esemény"))
    expect(screen.getByLabelText("Utolsó nap")).toBeInTheDocument()

    submit()
    expect(screen.getByText("Többnapos eseménynél az utolsó nap is kötelező.")).toBeInTheDocument()
  })

  it("visszakapcsolva törli az utolsó napot, a rejtett mezőt nem ellenőrzi", () => {
    openListingForm()
    fireEvent.click(screen.getByLabelText("Többnapos esemény"))
    fireEvent.change(screen.getByLabelText("Utolsó nap"), { target: { value: "2020-01-01" } })
    fireEvent.click(screen.getByLabelText("Többnapos esemény"))

    submit()
    expect(screen.queryByText(/utolsó nap/i)).toBeNull()
    fireEvent.click(screen.getByLabelText("Többnapos esemény"))
    expect(screen.getByLabelText("Utolsó nap")).toHaveValue("")
  })

  it("szezonra mindig kell vége, jelölő nélkül; visszaváltva újra egynapos", () => {
    openListingForm()
    submit()
    fireEvent.click(screen.getByRole("radio", { name: "Egész szezonra" }))
    expect(screen.queryByLabelText("Többnapos esemény")).toBeNull()
    expect(screen.getByLabelText("Szezon vége")).toBeInTheDocument()
    // Az előző mentés „Kezdő nap” hibája nem marad a „Szezon kezdete” alatt.
    expect(screen.queryByText("Kezdő nap megadása kötelező.")).toBeNull()

    fireEvent.click(screen.getByRole("radio", { name: "Egy eseményre" }))
    expect(screen.getByLabelText("Többnapos esemény")).not.toBeChecked()
    expect(screen.queryByLabelText("Utolsó nap")).toBeNull()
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

describe("csapatmeghívó", () => {
  it("a nyitás után megérkező meghívott cím is bekerül a mezőbe, a már kitöltött mezők megmaradnak", () => {
    const { rerender } = render(<AuthGateModal open onOpenChange={vi.fn()} initialView="register" teamInvite />)
    fireEvent.change(screen.getByLabelText("Teljes név"), { target: { value: "Kiss Anna" } })

    rerender(<AuthGateModal open onOpenChange={vi.fn()} initialView="register" teamInvite inviteEmail="tag@example.hu" />)

    expect(screen.getByLabelText("E-mail cím")).toHaveValue("tag@example.hu")
    expect(screen.getByLabelText("E-mail cím")).toHaveAttribute("readonly")
    expect(screen.getByLabelText("Teljes név")).toHaveValue("Kiss Anna")
  })
})

describe("belépés Google-lel és Facebookkal", () => {
  beforeEach(() => {
    window.localStorage.clear()
    signInWithOAuth.mockResolvedValue({ data: {}, error: null })
  })

  it("a jelentkezés közben megnyitott ablakból a hirdetéshez tér vissza, és a megírt jelentkezést megőrzi", async () => {
    render(<AuthGateModal open onOpenChange={vi.fn()} initialView="login" application={{ listingId: "hirdetes-1", message: "Szia!" }} />)
    fireEvent.click(screen.getByRole("button", { name: "Folytatás Google-fiókkal" }))
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1))
    const [{ provider, options }] = signInWithOAuth.mock.calls[0]
    expect(provider).toBe("google")
    expect(options.queryParams).toEqual({ prompt: "select_account" })
    const redirect = new URL(options.redirectTo)
    expect(redirect.pathname).toBe("/auth/callback")
    expect(redirect.searchParams.get("next")).toBe("/hirdetes/hirdetes-1")
    expect(JSON.parse(window.localStorage.getItem("matrozkereso:kozossegi-belepes") ?? "{}")).toMatchObject({
      provider: "google",
      application: { listingId: "hirdetes-1", message: "Szia!" },
      skipper: false,
    })
  })

  it("a regisztrációnál is ott van mindkét gomb, a Facebook nem kér fiókválasztást", async () => {
    render(<AuthGateModal open onOpenChange={vi.fn()} initialView="register" />)
    fireEvent.click(screen.getByRole("button", { name: "Folytatás Facebookkal" }))
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1))
    expect(signInWithOAuth.mock.calls[0][0].provider).toBe("facebook")
    expect(signInWithOAuth.mock.calls[0][0].options.queryParams).toBeUndefined()
  })

  it("e-mailes csapatmeghívónál nincs ilyen gomb: a meghívó a meghívott címre szól", () => {
    render(<AuthGateModal open onOpenChange={vi.fn()} initialView="login" teamInvite inviteEmail="tag@example.hu" />)
    expect(screen.queryByRole("button", { name: "Folytatás Google-fiókkal" })).not.toBeInTheDocument()
  })

  it("ha nem indul el, szól, és újra lehet próbálni", async () => {
    signInWithOAuth.mockResolvedValue({ data: {}, error: new Error("provider is not enabled") })
    render(<AuthGateModal open onOpenChange={vi.fn()} initialView="login" />)
    fireEvent.click(screen.getByRole("button", { name: "Folytatás Google-fiókkal" }))
    expect(await screen.findByText(/nem sikerült elindítani/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Folytatás Google-fiókkal" })).toBeEnabled()
  })
})
