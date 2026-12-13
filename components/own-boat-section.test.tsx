import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { result } = vi.hoisted(() => ({ result: { data: [] as Record<string, unknown>[], error: null as unknown } }))
vi.mock("@/lib/supabase", () => {
  const query = { select: () => query, eq: () => query, order: () => query, limit: () => Promise.resolve(result) }
  return { supabase: { from: () => query } }
})

import { OwnBoatSection } from "./own-boat-section"
import { OwnBoatCard } from "./crew/own-boat-card"

beforeEach(() => {
  result.data = []
  result.error = null
})

describe("saját hajó a Profilomban", () => {
  it("hajó nélkül a hajófelvételt kínálja, és elmondja, hogy a matrózprofil megmarad", async () => {
    render(<OwnBoatSection userId="u1" />)

    expect(await screen.findByRole("heading", { name: "Kapitány is vagy?" })).toBeTruthy()
    expect(screen.getByText("A matrózprofilod és a tapasztalati szinted megmarad.")).toBeTruthy()
    expect(screen.getByRole("link", { name: "Hajó felvétele" }).getAttribute("href")).toBe("/kapitany-dashboard?hajo=uj")
  })

  it("hajóval a hajót és a kapitányi pultot mutatja", async () => {
    result.data = [{ name: "Szélvihar II", type: "75-ös cirkáló" }]
    render(<OwnBoatSection userId="u1" />)

    expect(await screen.findByRole("heading", { name: "Hajóm" })).toBeTruthy()
    expect(screen.getByText("Szélvihar II")).toBeTruthy()
    expect(screen.getByText("75-ös cirkáló · kapitány vagy")).toBeTruthy()
    expect(screen.getByRole("link", { name: "Hajóm kezelése" }).getAttribute("href")).toBe("/kapitany-dashboard")
    expect(screen.queryByText("Kapitány is vagy?")).toBeNull()
  })

  it("lekérdezési hibánál nem mutat semmit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    result.error = { message: "hiba" }
    const { container } = render(<OwnBoatSection userId="u1" />)
    await Promise.resolve()
    expect(container.textContent).toBe("")
  })
})

describe("Van saját hajód? kártya", () => {
  it("a hajófelvétel ablakára visz", () => {
    render(<OwnBoatCard />)
    expect(screen.getByRole("link", { name: "Hajó felvétele" }).getAttribute("href")).toBe("/kapitany-dashboard?hajo=uj")
  })
})
