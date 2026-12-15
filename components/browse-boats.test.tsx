import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

let query = ""
let userId: string | null = null
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query), usePathname: () => "/bongeszes" }))
vi.mock("@/lib/supabase", () => ({ supabase: {} }))
vi.mock("@/components/auth-provider", () => ({ useAuth: () => ({ user: userId ? { id: userId } : null, status: "ready", session: null }) }))
// A belépett matróz szintje; alapból nincs (vendég, kapitány, szint nélkül).
let viewerLevel: Level | null = null
vi.mock("@/components/browse/use-viewer-level", () => ({
  useViewerLevel: () => ({ ready: true, level: viewerLevel, fit: viewerLevel === "kezdo" ? ["kezdo"] : viewerLevel === "halado" ? ["kezdo", "halado"] : null }),
}))

import { BrowseBoats } from "@/components/browse-boats"
import { forgetBrowseResults } from "@/components/listing/browse-memory"
import { browseResultsKey, readBrowseFilters, type BrowseResults, type ListingRow } from "@/lib/browse-listings"
import type { Level } from "@/lib/mock-data"

const row = (patch: Partial<ListingRow> = {}): ListingRow => ({
  id: "a1", isOwnListing: false, boatName: "Szellő", boatType: "Bavaria 34", harbor: "Füred", image: null, imageFocusX: 50, imageFocusY: 50,
  commitment: "egy-verseny", event: "Évadnyitó", location: "Balatonfüred", date: "máj. 8., szombat", startDate: "2027-05-08", endDate: null, createdAt: null,
  roles: ["mancsaft"], crewNeeded: 2, level: "kezdo", applicationStatus: null, maxApplicants: null, activeApplicationCount: 0,
  ...patch,
})

// A szerver által betöltött első lap, ugyanazokkal a szűrőkkel, mint a címsor: így a komponens nem tölt újra.
function renderPage(search: string, results: Partial<BrowseResults> = {}) {
  query = search
  const fit: Level[] | null = viewerLevel === "kezdo" ? ["kezdo"] : viewerLevel === "halado" ? ["kezdo", "halado"] : null
  const key = browseResultsKey(userId, readBrowseFilters(new URLSearchParams(search)), fit)
  render(<BrowseBoats initial={{ key, results: { listings: [], totalCount: 0, hasMore: false, nextPage: 1, ...results } }} />)
}

// Az idei év: a hónapfejléc csak más évnél kap évszámot.
const YEAR = new Date().getFullYear()

beforeEach(() => {
  forgetBrowseResults()
  query = ""
  userId = null
  viewerLevel = null
  window.history.replaceState(null, "", "/bongeszes")
})

describe("BrowseBoats üres találat", () => {
  it("szűrő nélkül nem kéri a szűrők lazítását, hanem megmondja, hogy most nincs hirdetés", () => {
    renderPage("")
    expect(screen.getByText("Most épp nincs meghirdetett szabad hely")).toBeInTheDocument()
    expect(screen.queryByText(/lazítani a szűrési feltételeken/)).not.toBeInTheDocument()
    expect(screen.getByText("0 hirdetés")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Regisztrálok" })).toHaveAttribute("href", "/?auth=register")
    expect(screen.getByRole("link", { name: "Kapitány vagy? Hirdess szabad helyet" })).toBeInTheDocument()
  })

  it("belépve nem kínál regisztrációt, a kapitány a hirdetésfeladásra jut", () => {
    userId = "u1"
    renderPage("")
    expect(screen.queryByRole("link", { name: "Regisztrálok" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Kapitány vagy? Hirdess szabad helyet" })).toHaveAttribute("href", "/kapitany-dashboard?hirdetes=uj")
  })

  it("a rendezés nem számít szűrőnek", () => {
    renderPage("sort=newest")
    expect(screen.getByText("Most épp nincs meghirdetett szabad hely")).toBeInTheDocument()
  })

  it("beállított szűrőnél a szűrők lazítását javasolja, és a törlés mindet elveszi", () => {
    renderPage("level=kezdo&post=taktikus")
    expect(screen.getByText("Nincs a szűrőknek megfelelő szabad hely")).toBeInTheDocument()
    expect(screen.getByText("Szűrve: 0 találat")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Szűrők törlése" }))
    expect(window.location.search).toBe("")
  })

  it("keresőszónál is a szűrők lazítását javasolja", () => {
    renderPage("q=Sirocco")
    expect(screen.getByText("Nincs a szűrőknek megfelelő szabad hely")).toBeInTheDocument()
    expect(screen.getByText("Keresve: 0 találat")).toBeInTheDocument()
  })
})

describe("BrowseBoats lista", () => {
  it("a hirdetéseket egy-egy linkes sorban mutatja, Részletek és Jelentkezés gomb nélkül", () => {
    renderPage("", { listings: [row()], totalCount: 1 })
    const items = screen.getAllByRole("listitem")
    expect(items).toHaveLength(1)
    expect(within(items[0]).getAllByRole("link")).toHaveLength(1)
    expect(screen.getByText("máj. 8., szombat · Balatonfüred")).toBeInTheDocument()
    expect(screen.queryByText("Részletek")).not.toBeInTheDocument()
    expect(screen.queryByText("Jelentkezés")).not.toBeInTheDocument()
  })

  it("elöl az Egész szezonra csoport, utána a hónapok; a szám csak teljes csoportnál látszik", () => {
    const listings = [
      row({ id: "s1", commitment: "szezon", startDate: `${YEAR}-04-17`, endDate: `${YEAR}-09-30` }),
      row({ id: "m1", startDate: `${YEAR}-05-08` }),
      row({ id: "j1", startDate: `${YEAR}-06-05` }),
    ]
    renderPage("", { listings, totalCount: 30, hasMore: true })
    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(["Szűrés", "Egész szezonra · 1", "Május · 1", "Június"])
    expect(screen.getByRole("button", { name: "További hirdetések (még 27)" })).toBeInTheDocument()
    expect(screen.getByText("Betöltve: 3 / 30 hirdetés")).toBeInTheDocument()
  })

  it("Legújabb rendezésnél nincs hónapcsoport, a sor a feladás idejét mutatja", () => {
    const today = new Date().toISOString()
    renderPage("sort=newest", { listings: [row({ createdAt: today })], totalCount: 1 })
    expect(screen.getByRole("heading", { name: "Legújabb hirdetések" })).toBeInTheDocument()
    expect(screen.getByText("Ma")).toBeInTheDocument()
  })

  it("kevés hirdetésnél a vendég regisztrációt és hirdetésfeladást kap", () => {
    renderPage("", { listings: [row(), row({ id: "a2" })], totalCount: 2 })
    expect(screen.getByText("Most 2 hirdetés van")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Regisztrálok" })).toBeInTheDocument()
  })

  it("a kapitány a saját hirdetése mellé megkapja, hol szerkesztheti", () => {
    userId = "u1"
    renderPage("", { listings: [row({ isOwnListing: true })], totalCount: 1 })
    expect(screen.getByRole("link", { name: "Hajóm" })).toHaveAttribute("href", "/kapitany-dashboard")
    expect(screen.getByText(/Itt úgy látod őket, ahogy a matrózok/)).toBeInTheDocument()
  })
})

describe("BrowseBoats szűrők", () => {
  it("a Szűrők gomb mutatja az aktív szűrők számát, a rendezés nem számít", () => {
    renderPage("level=kezdo&post=taktikus,fordeck&sort=newest")
    expect(screen.getByRole("button", { name: "Szűrők · 2" })).toBeInTheDocument()
  })

  it("a csík azonnal szűr, és a címsorba írja a régi paramétert", () => {
    renderPage("")
    fireEvent.click(screen.getAllByRole("button", { name: "Egész szezon" })[0])
    expect(window.location.search).toBe("?commitment=szezon")
  })

  it("a panelben a kezdőbarát kapcsoló azonnal érvényes, a gomb csak bezár", async () => {
    renderPage("")
    fireEvent.click(screen.getByRole("button", { name: "Szűrők" }))
    const dialog = await screen.findByRole("dialog", { name: "Szűrés" })
    fireEvent.click(within(dialog).getByRole("switch", { name: "Csak kezdőbarát" }))
    expect(window.location.search).toBe("?level=kezdo")
    expect(within(dialog).getByRole("button", { name: "Bezárás" })).toBeInTheDocument()
  })
})

describe("BrowseBoats szint szerint", () => {
  const fitRow = (id: string, startDate: string) => row({ id, event: id, startDate, levelFit: true })
  const restRow = (id: string, startDate: string) => row({ id, event: id, startDate, level: "halado", levelFit: false })

  it("a belépett kezdő két szakaszt kap, a nem illők címkéje „Haladóknak”", () => {
    userId = "u1"
    viewerLevel = "kezdo"
    renderPage("", { listings: [fitRow("Évadnyitó", `${YEAR + 1}-05-08`), restRow("Kékszalag", `${YEAR + 1}-07-10`)], totalCount: 2, levelCounts: { fit: 1, rest: 1 } })
    expect(screen.getByRole("heading", { name: "neked illik · 1" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "tapasztaltabb legénységet keresnek · 1" })).toBeInTheDocument()
    expect(screen.getByText("Jelentkezhetsz, a kapitány dönt.")).toBeInTheDocument()
    expect(screen.getByText("Haladóknak")).toBeInTheDocument()
    expect(screen.getByText("Kezdő szinted szerint:")).toBeInTheDocument()
  })

  it("a „Csak nekem illők” kapcsoló kezdőnél ?level=kezdo", () => {
    userId = "u1"
    viewerLevel = "kezdo"
    renderPage("", { listings: [fitRow("Évadnyitó", `${YEAR + 1}-05-08`)], totalCount: 1, levelCounts: { fit: 1, rest: 0 } })
    fireEvent.click(screen.getAllByRole("switch", { name: "Csak nekem illők" })[0])
    expect(window.location.search).toBe("?level=kezdo")
  })

  it("haladónál profi hirdetés nélkül marad a „Csak kezdőbarát”, és nincs szint-sáv", () => {
    userId = "u1"
    viewerLevel = "halado"
    renderPage("", { listings: [fitRow("Évadnyitó", `${YEAR + 1}-05-08`)], totalCount: 1, levelCounts: { fit: 1, rest: 0 } })
    expect(screen.queryByText("Haladó szinted szerint:")).not.toBeInTheDocument()
    expect(screen.getAllByRole("switch", { name: "Csak kezdőbarát" }).length).toBeGreaterThan(0)
  })

  it("haladónál profi hirdetéssel a kapcsoló ?level=halado", () => {
    userId = "u1"
    viewerLevel = "halado"
    renderPage("", { listings: [fitRow("Évadnyitó", `${YEAR + 1}-05-08`), row({ id: "p", event: "Profi", level: "profi", levelFit: false })], totalCount: 2, levelCounts: { fit: 1, rest: 1 } })
    expect(screen.getByText("Profiknak")).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole("switch", { name: "Csak nekem illők" })[0])
    expect(window.location.search).toBe("?level=halado")
  })

  it("vendégnél egy lista, szakaszok nélkül", () => {
    renderPage("", { listings: [row()], totalCount: 1 })
    expect(screen.queryByRole("heading", { name: /neked illik/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/szinted szerint/)).not.toBeInTheDocument()
  })
})

describe("BrowseBoats szabad hely értesítés", () => {
  it("üres találatnál a vendég kérheti; a panel a szűrőből és a szintből sorolja a feltételt", async () => {
    renderPage("post=fordeck&commitment=szezon")
    fireEvent.click(screen.getByRole("button", { name: "Szólj, ha lesz ilyen hely" }))
    const dialog = await screen.findByRole("dialog", { name: "Levelet küldünk, ha lesz" })
    expect(within(dialog).getByText("Orrban, vagy bármi (segítő legénység)")).toBeInTheDocument()
    expect(within(dialog).getByText("a profilodban megadott szinted szerint")).toBeInTheDocument()
    expect(within(dialog).getByText("egész szezonra")).toBeInTheDocument()
    expect(within(dialog).getByText("Legfeljebb heti egy összefoglaló")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Kérem, regisztrálok" })).toBeInTheDocument()
  })

  it("kevés találatnál szűrővel is kérheti", () => {
    renderPage("post=fordeck", { listings: [row()], totalCount: 1 })
    expect(screen.getByText("Kevés ilyen hely van most")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Szólj, ha lesz ilyen hely" })).toBeInTheDocument()
  })
})
