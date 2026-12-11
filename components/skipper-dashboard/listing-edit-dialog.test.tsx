import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { authorizedFetch } = vi.hoisted(() => ({ authorizedFetch: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: {} }))
vi.mock("@/components/crew/crew-data", () => ({ authorizedFetch }))
vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) => <input id={id} value={value} onChange={(event) => onChange(event.target.value)} />,
}))

import { ListingEditDialog } from "./listing-edit-dialog"
import { toListing, type AdRow } from "./listings"

const year = new Date().getFullYear() + 1
const ad: AdRow = {
  id: "h1", event_id: "e1", commitment: "egy-verseny", title: "Balatoni Évadnyitó", location: "Balatonfüred", date_text: "", start_date: `${year}-05-08`, end_date: null,
  positions: ["mancsaft"], crew_needed: 2, experience_level: "kezdo", captain_note: null, max_applicants: 25, is_active: true, cancelled_at: null,
}
const handlers = { onSaved: vi.fn(), onEditEvent: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() }
const show = (changes: Partial<AdRow> = {}) => render(<ListingEditDialog listing={toListing({ ...ad, ...changes })} pendingCount={1} hasApplicants {...handlers} />)
const sent = () => JSON.parse(authorizedFetch.mock.calls[0][1].body)

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  authorizedFetch.mockResolvedValue({ ok: true, json: async () => ({ ok: true, listing: ad, applicants: 0 }) })
})

describe("hirdetés szerkesztése", () => {
  it("eseményhez tartozónál csak azt engedi átírni, ami a hirdetésé", async () => {
    show()
    expect(screen.queryByLabelText("Cím")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Esemény szerkesztése" }))
    expect(handlers.onEditEvent).toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Kormányos" }))
    fireEvent.click(screen.getByRole("button", { name: "Eggyel több" }))
    fireEvent.click(screen.getByRole("checkbox", { name: "Kezdőket is szívesen látok" }))
    // A jelentkezői korlát már nem választható, és a mentés sem küldi.
    expect(screen.queryByText("Legfeljebb ennyi jelentkezőt fogadsz")).toBeNull()
    fireEvent.change(screen.getByLabelText("Üzenet a jelentkezőknek"), { target: { value: "Indulás pénteken." } })
    fireEvent.click(screen.getByRole("button", { name: "Mentés" }))
    await waitFor(() => expect(handlers.onSaved).toHaveBeenCalledWith(ad, 0))
    expect(sent()).toMatchObject({ listingId: "h1", positions: ["mancsaft", "kormanyos"], crewNeeded: 3, beginner: false, note: "Indulás pénteken." })
    expect(sent()).not.toHaveProperty("maxApplicants")
  })

  it("poszt nélkül nem ment, és megmondja, miért", () => {
    show()
    fireEvent.click(screen.getByRole("button", { name: "Segítő legénység" }))
    fireEvent.click(screen.getByRole("button", { name: "Mentés" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Jelölj be legalább egy posztot.")
    expect(authorizedFetch).not.toHaveBeenCalled()
  })

  it("önálló hirdetésnél a helyszín változásakor szól, hogy a jelentkezők levelet kapnak", async () => {
    show({ event_id: null })
    expect(screen.getByText(/csak akkor írunk, ha a nap vagy a helyszín változik/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("Helyszín"), { target: { value: "Tihany" } })
    expect(screen.getByText(/a jelentkezők mentés után levelet kapnak/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Mentés" }))
    await waitFor(() => expect(handlers.onSaved).toHaveBeenCalled())
    expect(sent()).toMatchObject({ title: "Balatoni Évadnyitó", location: "Tihany", startDate: `${year}-05-08`, endDate: "" })
  })

  it("a szerver hibáját kiírja, és nyitva marad", async () => {
    authorizedFetch.mockResolvedValue({ ok: false, json: async () => ({ error: "Ezt a hirdetést közben lezárták, már nem szerkeszthető." }) })
    show()
    fireEvent.click(screen.getByRole("button", { name: "Mentés" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("közben lezárták")
    expect(screen.getByRole("button", { name: "Mentés" })).toBeEnabled()
    expect(handlers.onSaved).not.toHaveBeenCalled()
  })
})
