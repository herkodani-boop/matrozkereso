import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth, insert, rows, updateUser, fetchMock, router } = vi.hoisted(() => ({
  router: { back: vi.fn() },
  auth: { status: "ready", user: null as null | { id: string; user_metadata?: Record<string, unknown> } },
  insert: vi.fn(),
  rows: { applications: [] as { id: string; ad_id: string; status: string }[], members: [] as { id: string }[] },
  updateUser: vi.fn().mockResolvedValue({ error: null }),
  fetchMock: vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }),
}))

vi.mock("@/components/auth-provider", () => ({ useAuth: () => auth }))
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => router }))
vi.mock("@/lib/profile", () => ({ ensureProfile: vi.fn().mockResolvedValue(true) }))
vi.mock("@/lib/supabase", () => {
  // A lekérdezés láncának bármelyik pontja megvárható; a végeredmény a tábla sora.
  const chain = (data: unknown) => {
    const link: Record<string, unknown> = { then: (resolve: (value: unknown) => void) => resolve({ data, error: null }) }
    for (const name of ["select", "eq", "in", "limit", "maybeSingle"]) link[name] = () => link
    return link
  }
  return {
    supabase: {
      auth: { getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "t" } } }), updateUser },
      from: (table: string) => ({
        select: () => chain(table === "applications" ? rows.applications : rows.members),
        insert: (values: unknown) => ({ select: () => ({ single: () => insert(values) }) }),
      }),
    },
  }
})
vi.mock("@/components/auth-gate-modal", () => ({
  AuthGateModal: ({ initialView, application, returnTo }: { initialView: string; application: { message: string } | null; returnTo: string }) => (
    <div data-testid="auth">{[initialView, application?.message, returnTo].join("|")}</div>
  ),
}))

import { noteOpenedFromBrowse } from "@/components/listing/browse-memory"
import { ListingView } from "@/components/listing/listing-view"
import type { ListingSummary, PublicListing } from "@/lib/listing-data"

const listing: PublicListing = {
  id: "f08f7baf-1c2d-4e5f-8a9b-0c1d2e3f4a5b", path: "/hirdetes/balatoni-evadnyito-f08f7baf", state: "open", title: "Balatoni Évadnyitó", commitment: "egy-verseny", eventType: "Verseny",
  startDate: "2027-05-08", endDate: null, dateText: "2027. 05. 08.", location: "Balatonfüred", crewNeeded: 2, level: "kezdo", roles: ["mancsaft", "jib-trim"], note: "Vidám csapat vagyunk.",
  captainId: "kapitany", captainName: "Dániel", boat: { id: "b1", name: "Sirocco", type: "75-ös cirkáló", imageUrl: null, focusX: 50, focusY: 50 },
}
const other = (id: string, captainId: string): ListingSummary => ({ id, path: `/hirdetes/${id}`, title: `Másik ${id}`, commitment: "egy-verseny", startDate: "2027-06-05", endDate: "2027-06-06", dateText: "", boatName: "Pogácsa", crewNeeded: 3, beginner: true, captainId })
const show = (changes: Partial<PublicListing> = {}, others: ListingSummary[] = []) => render(<ListingView listing={{ ...listing, ...changes }} others={others} />)
// Az elsődleges gomb telefonon az alsó sávban, gépen a jobb oldali kártyán is ott van.
const tap = (name: string) => fireEvent.click(screen.getAllByRole("button", { name })[0])

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("scrollTo", vi.fn())
  window.localStorage.clear()
  window.history.replaceState(null, "", listing.path)
  Object.assign(auth, { status: "ready", user: null })
  Object.assign(rows, { applications: [], members: [] })
  insert.mockResolvedValue({ data: { id: "a1" }, error: null })
})

describe("a hirdetés oldala", () => {
  it("belépés nélkül mutatja, mi, mikor, hol, és hogy kit keresnek", () => {
    show()
    expect(screen.getByRole("heading", { level: 1, name: "Balatoni Évadnyitó" })).toBeInTheDocument()
    expect(screen.getAllByText("Május 8., szombat").length).toBeGreaterThan(0)
    expect(screen.getAllByText("2 főt keresnek").length).toBeGreaterThan(0)
    expect(screen.getByText("A génua és a spinakker beállítása.")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Dániel, a kapitány" })).toBeInTheDocument()
  })

  it("belépés nélkül is elkezdhető a jelentkezés, és a szöveg a regisztrációval megy tovább", async () => {
    show()
    tap("Jelentkezem")
    fireEvent.click(screen.getByRole("radio", { name: "Orrvitorla-kezelő" }))
    fireEvent.change(screen.getByLabelText("Pár szó magadról"), { target: { value: "Két éve vitorlázom." } })
    fireEvent.click(screen.getByRole("button", { name: "Jelentkezés elküldése" }))
    expect((await screen.findByTestId("auth")).textContent).toBe("register|Jelentkezett pozíció: Orrvitorla-kezelő\n\nKét éve vitorlázom.|/hirdetes/balatoni-evadnyito-f08f7baf")
    expect(insert).not.toHaveBeenCalled()
  })

  it("a regisztrációnál megőrzött jelentkezést a megerősítés után egyszer elküldi", async () => {
    auth.user = { id: "vera", user_metadata: { pending_application: { listingId: listing.id, message: "Szívesen mennék.", at: Date.now() } } }
    show({}, [other("x1", "mas"), other("x2", "vera")])
    expect(await screen.findByText("Elküldtük a jelentkezésedet")).toBeInTheDocument()
    expect(insert).toHaveBeenCalledExactlyOnceWith([{ ad_id: listing.id, user_id: "vera", message: "Szívesen mennék." }])
    expect(updateUser).toHaveBeenCalledWith({ data: { pending_application: null } })
    // Több hely ajánlása, a saját hirdetése nélkül.
    expect(screen.getByText("Másik x1")).toBeInTheDocument()
    expect(screen.queryByText("Másik x2")).not.toBeInTheDocument()
  })

  it("ha közben lezárták, megmondja, hogy a jelentkezés nem ment el", async () => {
    auth.user = { id: "jolan", user_metadata: { pending_application: { listingId: "0b6f8f2e-3c1d-4a5b-9e7f-1a2b3c4d5e6f", message: "x", at: Date.now() } } }
    show({ id: "0b6f8f2e-3c1d-4a5b-9e7f-1a2b3c4d5e6f", state: "closed" })
    expect(await screen.findByRole("alert")).toHaveTextContent("A jelentkezésed nem ment el")
    expect(screen.getByText(/a kapitány lezárta a hirdetést/)).toBeInTheDocument()
    expect(insert).not.toHaveBeenCalled()
  })

  it("aki már jelentkezett, az állapotát látja, és visszavonhatja", async () => {
    auth.user = { id: "mate" }
    rows.applications = [{ id: "a7", ad_id: listing.id, status: "pending" }]
    show()
    expect((await screen.findAllByText("Jelentkeztél, elbírálás alatt.")).length).toBeGreaterThan(0)
    expect(screen.queryByRole("button", { name: "Jelentkezem" })).not.toBeInTheDocument()
    tap("Visszavonom")
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Jelentkezem" }).length).toBeGreaterThan(0))
    expect(fetchMock.mock.calls[0][0]).toBe("/api/applications/withdraw")
  })

  it("a csapattagot a Csapataim oldalra, a kapitányt a kezeléshez viszi", async () => {
    auth.user = { id: "anna" }
    rows.members = [{ id: "m1" }]
    const { unmount } = show()
    expect((await screen.findAllByRole("link", { name: "Csapataim" }))[0]).toHaveAttribute("href", "/csapataim?hajo=b1")
    unmount()
    auth.user = { id: "kapitany" }
    show()
    expect(screen.getAllByText("Ez a te hirdetésed, így látják mások.").length).toBeGreaterThan(0)
    expect(screen.getAllByRole("link", { name: "Kezelés" })[0]).toHaveAttribute("href", `/kapitany-dashboard?jelentkezok=${listing.id}`)
  })

  it("a vissza link a listáról nyitott hirdetésről az előzményekben lép vissza, máskor a lista elejére visz", () => {
    const { unmount } = show()
    expect(screen.getByRole("link", { name: "Szabad helyek" })).toHaveAttribute("href", "/bongeszes")
    unmount()
    // A Szabad helyek kártyájára koppintott, majd megnyílt a hirdetés.
    noteOpenedFromBrowse(listing.path)
    show()
    expect(fireEvent.click(screen.getByRole("link", { name: "Szabad helyek" }))).toBe(false)
    expect(router.back).toHaveBeenCalledOnce()
  })

  it("lezárt hirdetésről és az elküldött jelentkezés után is vissza lehet lépni a listára", async () => {
    const { unmount } = show({ state: "closed" })
    expect(screen.getByRole("link", { name: "Szabad helyek" })).toHaveAttribute("href", "/bongeszes")
    unmount()
    // Másik hirdetés: a megőrzött jelentkezést hirdetésenként egyszer küldi el, ezt egy korábbi eset már elhasználta.
    const id = "7c3e9a1b-2d4f-4a6b-8c0d-1e2f3a4b5c6d"
    auth.user = { id: "vera", user_metadata: { pending_application: { listingId: id, message: "Szívesen mennék.", at: Date.now() } } }
    show({ id, path: "/hirdetes/nyari-tura-7c3e9a1b" })
    expect(await screen.findByText("Elküldtük a jelentkezésedet")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Szabad helyek" })).toHaveAttribute("href", "/bongeszes")
  })

  it("lejárt, elmaradt és betelt hirdetésre nem enged jelentkezni, de mutat mást", () => {
    const { unmount } = show({ state: "cancelled" }, [other("x1", "mas")])
    expect(screen.getByText("Ez az alkalom elmarad, ezért nem lehet rá jelentkezni.")).toBeInTheDocument()
    expect(within(screen.getByRole("link", { name: /Másik x1/ })).getByText("Június 5–6. · Pogácsa · 3 fő")).toBeInTheDocument()
    unmount()
    show({ state: "full" })
    expect(screen.queryByRole("button", { name: "Jelentkezem" })).not.toBeInTheDocument()
    expect(screen.getAllByText(/már elég jelentkező van/).length).toBeGreaterThan(0)
  })
})
