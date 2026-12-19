import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { RaceCalendarEntry } from "@/lib/race-calendar"

const nextYear = new Date().getFullYear() + 1
let nextId = 1
function race(title: string, startDate: string, boatClasses: string[]): RaceCalendarEntry {
  return {
    id: nextId++,
    title,
    startDate: `${nextYear}-${startDate}`,
    endDate: `${nextYear}-${startDate}`,
    oneDay: true,
    location: "Balatonfüred",
    category: "Verseny",
    host: null,
    boatClasses,
    homepage: null,
    detailsUrl: "https://mvszhirdetotabla.hu/proba",
  }
}
const ALL_YARDSTICK = ["Yardstick I. csoport", "Yardstick II. csoport", "Yardstick III. csoport"]
const RACES = [
  race("Balatoni Évadnyitó", "05-08", ["Dolphin", ...ALL_YARDSTICK]),
  race("70-es cirkáló Országos Bajnokság", "06-03", ["70-es cirkáló"]),
  race("Kékszalag", "07-08", ["70-es cirkáló", "ORC", ...ALL_YARDSTICK]),
  race("J24 Országos Bajnokság", "09-02", ["J24"]),
  race("Optimist Kupa", "09-21", ["Optimist"]),
]

// A versenyválasztó a naptárat évenként egyszer tölti le (modulszintű tárban): minden próba friss modult kap.
async function renderPicker(boatType: string | null, existingEvents?: { title: string; startDate: string; details: string }[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const year = Number(new URL(url, "https://example.test").searchParams.get("year"))
      return new Response(JSON.stringify({ year, source: "live", races: year === nextYear ? RACES : [] }))
    }),
  )
  const { RaceCalendarPicker } = await import("@/components/skipper-dashboard/race-calendar-picker")
  const view = render(<RaceCalendarPicker onSelect={() => {}} onClose={() => {}} boatType={boatType} existingEvents={existingEvents} />)
  await screen.findAllByRole("listitem")
  return view
}

const shownRaces = () => screen.getAllByRole("listitem").map((item) => item.querySelector("p")?.textContent)

describe("RaceCalendarPicker boat filters", () => {
  beforeEach(() => {
    vi.resetModules()
    window.localStorage.clear()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("filters to the boat's class and to the Yardstick races, together or separately", async () => {
    await renderPicker("70-es cirkáló")
    // A hajó osztályának versenyei elöl, külön csoportban, utána a többi időrendben.
    expect(shownRaces()).toEqual(["70-es cirkáló Országos Bajnokság", "Kékszalag", "Balatoni Évadnyitó", "J24 Országos Bajnokság"])
    expect(screen.getByText("A hajód osztálya · 70-es cirkáló")).toBeInTheDocument()

    const ownClass = screen.getByLabelText("A hajód osztálya: 70-es cirkáló (2)")
    const yardstick = screen.getByLabelText("Yardstick-versenyek (2)")

    fireEvent.click(ownClass)
    expect(shownRaces()).toEqual(["70-es cirkáló Országos Bajnokság", "Kékszalag"])

    fireEvent.click(yardstick)
    expect(shownRaces()).toEqual(["70-es cirkáló Országos Bajnokság", "Kékszalag", "Balatoni Évadnyitó"])
    expect(screen.getByText(/Minden Yardstick-versenyt mutatunk/)).toBeInTheDocument()
    expect(screen.getAllByText("Yardstick I., II., III.")).toHaveLength(2)

    fireEvent.click(ownClass)
    expect(shownRaces()).toEqual(["Kékszalag", "Balatoni Évadnyitó"])
  })

  it("remembers the chosen filters the next time the list opens", async () => {
    const first = await renderPicker("70-es cirkáló")
    fireEvent.click(screen.getByLabelText("A hajód osztálya: 70-es cirkáló (2)"))
    first.unmount()

    await renderPicker("70-es cirkáló")
    expect(screen.getByLabelText("A hajód osztálya: 70-es cirkáló (2)")).toBeChecked()
    expect(shownRaces()).toEqual(["70-es cirkáló Országos Bajnokság", "Kékszalag"])
  })

  it("marks the races the captain has already added", async () => {
    await renderPicker(null, [
      { title: "Más név", startDate: "2000-01-01", details: "Versenykiírás és részletek: https://mvszhirdetotabla.hu/mas" },
      { title: "kékszalag", startDate: `${nextYear}-07-08`, details: "" },
    ])
    const marked = screen.getAllByRole("listitem").filter((item) => item.textContent?.includes("Már felvetted"))
    expect(marked.map((item) => item.querySelector("p")?.textContent)).toEqual(["Kékszalag"])
    expect(marked[0].querySelector("button")?.textContent).toBe("Újra")
  })

  it("offers only the Yardstick filter when the boat's type is not a calendar class", async () => {
    await renderPicker("Bavaria 34")
    expect(screen.queryByLabelText(/A hajód osztálya/)).toBeNull()
    expect(screen.getByLabelText("Yardstick-versenyek (2)")).toBeInTheDocument()
  })
})
