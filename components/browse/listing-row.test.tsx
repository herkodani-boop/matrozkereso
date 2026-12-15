import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { BrowseListingRow, crewSummary, listingMark, listingSpokenLabel } from "@/components/browse/listing-row"
import type { ListingRow } from "@/lib/browse-listings"

const listing = (patch: Partial<ListingRow> = {}): ListingRow => ({
  id: "a1",
  isOwnListing: false,
  boatName: "Szellő",
  boatType: "Bavaria Cruiser 34",
  harbor: "Balatonfüred",
  image: null,
  imageFocusX: 50,
  imageFocusY: 50,
  commitment: "egy-verseny",
  event: "Balatoni Évadnyitó",
  location: "Balatonfüred",
  date: "máj. 8., szombat",
  startDate: "2027-05-08",
  endDate: null,
  createdAt: null,
  roles: ["mancsaft", "fordeck"],
  crewNeeded: 2,
  level: "kezdo",
  applicationStatus: null,
  maxApplicants: null,
  activeApplicationCount: 0,
  ...patch,
})

describe("listingMark", () => {
  it("egy jelölés látszik, a megadott sorrendben", () => {
    const all = { isOwnListing: true, applicationStatus: "accepted" as const, maxApplicants: 1, activeApplicationCount: 1 }
    expect(listingMark(all)).toBe("own")
    expect(listingMark({ ...all, isOwnListing: false })).toBe("accepted")
    expect(listingMark({ ...all, isOwnListing: false, applicationStatus: "pending" })).toBe("pending")
    expect(listingMark({ ...all, isOwnListing: false, applicationStatus: "rejected" })).toBe("rejected")
    expect(listingMark({ ...all, isOwnListing: false, applicationStatus: null })).toBe("full")
    expect(listingMark({ ...all, isOwnListing: false, applicationStatus: null, maxApplicants: 2 })).toBeNull()
  })
})

describe("crewSummary", () => {
  it("két posztot néven, a többit számmal mutat", () => {
    expect(crewSummary(["mancsaft", "fordeck"], 2)).toBe("2 fő · Segítő, Orrban")
    expect(crewSummary(["kormanyos", "mast", "fordeck", "jib-trim"], 3)).toBe("3 fő · Kormányos, Árbocnál +2")
    expect(crewSummary(["fotós"], null)).toBe("fotós")
  })

  it("ha minden poszt kell, azt írja", () => {
    expect(crewSummary(["kormanyos", "taktikus", "main-trim", "jib-trim", "mast", "fordeck"], 4)).toBe("4 fő · Minden poszt")
  })
})

describe("BrowseListingRow", () => {
  it("az egész sor egy link, Részletek és Jelentkezés gomb nélkül", () => {
    render(<BrowseListingRow listing={listing()} />)
    const link = screen.getByRole("link")
    expect(link).toHaveAttribute("href", expect.stringContaining("a1"))
    expect(screen.queryByText("Részletek")).not.toBeInTheDocument()
    expect(screen.queryByText("Jelentkezés")).not.toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(1)
  })

  it("megmutatja a dátumot és helyszínt, a hajót és típusát, a létszámot és a szintet", () => {
    render(<BrowseListingRow listing={listing()} />)
    expect(screen.getByText("máj. 8., szombat · Balatonfüred")).toBeInTheDocument()
    expect(screen.getByText("Szellő")).toBeInTheDocument()
    expect(screen.getByText(/Bavaria Cruiser 34/)).toBeInTheDocument()
    expect(screen.getByText("2 fő · Segítő, Orrban")).toBeInTheDocument()
    expect(screen.getByText("Kezdőbarát")).toBeInTheDocument()
  })

  it("típus nélkül nincs lógó elválasztó", () => {
    render(<BrowseListingRow listing={listing({ boatType: "", harbor: "", location: "" })} />)
    expect(screen.getByText("máj. 8., szombat")).toBeInTheDocument()
    expect(screen.getByText("Szellő").parentElement?.textContent).toBe("Szellő")
  })

  it("létszám nélkül a posztok nagybetűvel kezdik a mondatot", () => {
    const row = listing({ crewNeeded: null, roles: ["mast"] })
    expect(listingSpokenLabel(row, null)).toContain(". Árbocnál. Kezdőbarát.")
  })

  it("a listában a feladás idejét és gépen a kikötőt is mutatja", () => {
    render(<BrowseListingRow listing={listing()} inList posted="Tegnap" />)
    expect(screen.getByText("Tegnap")).toBeInTheDocument()
    expect(screen.getByText("· Balatonfüred", { exact: false, selector: "span.lg\\:inline" })).toBeInTheDocument()
  })

  it("a képernyőolvasó a vászon szerinti mondatot kapja", () => {
    const row = listing({ applicationStatus: "pending" })
    expect(listingSpokenLabel(row, listingMark(row))).toBe(
      "Balatoni Évadnyitó, május 8., szombat, Balatonfüred. Szellő, Bavaria Cruiser 34. 2 fő: segítő legénység, orrban. Kezdőbarát. Jelentkeztél.",
    )
    render(<BrowseListingRow listing={row} />)
    expect(screen.getByRole("link")).toHaveAccessibleName(/Jelentkeztél\.$/)
  })

  it("dátum nélküli régi hirdetésnél a kapitány szövege a képernyőolvasónak is", () => {
    const row = listing({ startDate: null, date: "Egész szezon", location: "" })
    expect(listingSpokenLabel(row, null)).toContain("Balatoni Évadnyitó, Egész szezon.")
  })

  it("a jelölés a sorban látszik, egyszerre egy", () => {
    render(<BrowseListingRow listing={listing({ applicationStatus: "accepted", maxApplicants: 1, activeApplicationCount: 1 })} />)
    expect(screen.getByText("Elfogadtak")).toBeInTheDocument()
    expect(screen.queryByText("Betelt")).not.toBeInTheDocument()
  })

  it("a saját hirdetésen Saját hirdetés a jelölés", () => {
    render(<BrowseListingRow listing={listing({ isOwnListing: true })} />)
    expect(screen.getByText("Saját hirdetés")).toBeInTheDocument()
  })

  it("koppintáskor jelzi, hogy a listáról nyílt a hirdetés", () => {
    const onOpen = vi.fn()
    render(<BrowseListingRow listing={listing()} onOpen={onOpen} />)
    const link = screen.getByRole("link")
    link.addEventListener("click", (event) => event.preventDefault())
    link.click()
    expect(onOpen).toHaveBeenCalledWith(expect.stringContaining("a1"))
  })

  it("előnézetben nem link, és nincs jelölés", () => {
    render(<BrowseListingRow listing={listing({ isOwnListing: true, applicationStatus: "accepted" })} preview />)
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.queryByText("Saját hirdetés")).not.toBeInTheDocument()
    expect(screen.queryByText("Elfogadtak")).not.toBeInTheDocument()
    expect(screen.getByText("Balatoni Évadnyitó")).toBeInTheDocument()
  })
})

describe("BrowseListingRow visszalépéskor", () => {
  it("a kiemelt sor kerete látszik, és a linkre kerül a fókusz", () => {
    render(<BrowseListingRow listing={listing()} highlighted />)
    const link = screen.getByRole("link")
    expect(link.className).toContain("inset-ring-2")
    expect(document.activeElement).toBe(link)
  })

  it("kiemelés nélkül nincs keret és nincs fókusz", () => {
    render(<BrowseListingRow listing={listing()} />)
    const link = screen.getByRole("link")
    expect(link.className).not.toContain("inset-ring-2")
    expect(document.activeElement).not.toBe(link)
  })
})
