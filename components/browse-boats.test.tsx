import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

let query = ""
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query), usePathname: () => "/bongeszes" }))
vi.mock("@/lib/supabase", () => ({ supabase: {} }))
vi.mock("@/components/auth-provider", () => ({ useAuth: () => ({ user: null, status: "ready", session: null }) }))

import { BrowseBoats } from "@/components/browse-boats"
import { browseResultsKey, readBrowseFilters } from "@/lib/browse-listings"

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
