import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

let query = ""
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query), usePathname: () => "/bongeszes" }))
vi.mock("@/lib/supabase", () => ({ supabase: {} }))
vi.mock("@/components/auth-provider", () => ({ useAuth: () => ({ user: null, status: "ready", session: null }) }))

import { BrowseBoats } from "@/components/browse-boats"
import { browseResultsKey, readBrowseFilters, type ListingRow } from "@/lib/browse-listings"

// A szerver által betöltött üres első lap, ugyanazokkal a szűrőkkel, mint a címsor: így a komponens nem tölt újra.
function renderEmpty(search: string) {
  query = search
  const key = browseResultsKey(null, readBrowseFilters(new URLSearchParams(search)))
  render(<BrowseBoats initial={{ key, results: { listings: [], totalCount: 0, hasMore: false, nextPage: 1 } }} />)
}

describe("BrowseBoats üres találat", () => {
  beforeEach(() => {
    query = ""
  })

  it("szűrő nélkül nem kéri a szűrők lazítását, hanem megmondja, hogy most nincs hirdetés", () => {
    renderEmpty("")
    expect(screen.getByText("Most épp nincs meghirdetett szabad hely")).toBeInTheDocument()
    expect(screen.queryByText(/lazítani a szűrési feltételeken/)).not.toBeInTheDocument()
    expect(screen.getByText("0 szabad hely")).toBeInTheDocument()
  })

  it("a rendezés nem számít szűrőnek", () => {
    renderEmpty("sort=newest")
    expect(screen.getByText("Most épp nincs meghirdetett szabad hely")).toBeInTheDocument()
  })

  it("beállított szűrőnél a szűrők lazítását javasolja", () => {
    renderEmpty("level=kezdo")
    expect(screen.getByText("Nincs a szűrőknek megfelelő szabad hely")).toBeInTheDocument()
    expect(screen.getByText("Próbálj lazítani a szűrési feltételeken.")).toBeInTheDocument()
  })

  it("keresőszónál is a szűrők lazítását javasolja", () => {
    renderEmpty("q=Sirocco")
    expect(screen.getByText("Nincs a szűrőknek megfelelő szabad hely")).toBeInTheDocument()
  })
})

describe("BrowseBoats lista", () => {
  it("a hirdetéseket egy-egy linkes sorban mutatja, Részletek és Jelentkezés gomb nélkül", () => {
    query = ""
    const row: ListingRow = {
      id: "a1", isOwnListing: false, boatName: "Szellő", boatType: "Bavaria 34", harbor: "Füred", image: null, imageFocusX: 50, imageFocusY: 50,
      commitment: "egy-verseny", event: "Évadnyitó", location: "Balatonfüred", date: "máj. 8., szombat", startDate: "2027-05-08", endDate: null, createdAt: null,
      roles: ["mancsaft"], crewNeeded: 2, level: "kezdo", applicationStatus: null, maxApplicants: null, activeApplicationCount: 0,
    }
    const key = browseResultsKey(null, readBrowseFilters(new URLSearchParams("")))
    render(<BrowseBoats initial={{ key, results: { listings: [row], totalCount: 1, hasMore: false, nextPage: 1 } }} />)
    expect(screen.getAllByRole("link")).toHaveLength(1)
    expect(screen.getByText("máj. 8., szombat · Balatonfüred")).toBeInTheDocument()
    expect(screen.queryByText("Részletek")).not.toBeInTheDocument()
    expect(screen.queryByText("Jelentkezés")).not.toBeInTheDocument()
  })
})
