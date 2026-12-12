import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { SupportTicketView } from "@/lib/support-types"
import { SupportInbox } from "./support-inbox"

const ticket = (overrides: Partial<SupportTicketView>): SupportTicketView => ({
  id: 1,
  status: "draft",
  category: "hiba",
  urgent: true,
  summary: "A hirdetés mentése hibára fut.",
  operatorNote: "Nézd meg a hirdetés mentését.",
  draftReply: "Szia!\nKöszönjük, utánanézünk.",
  sentReply: null,
  agentError: null,
  createdAt: "2026-12-12T19:30:00Z",
  decidedAt: null,
  feedback: { message: "Nem tudok hirdetést feladni.", pagePath: "/kapitany-dashboard", email: "anna.kiss@pelda.hu", createdAt: "2026-12-12T19:30:00Z" },
  ...overrides,
})

function serve(tickets: SupportTicketView[], aiReady = true) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") return new Response(JSON.stringify({ ok: true }))
    return new Response(JSON.stringify({ tickets, aiReady }))
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

describe("SupportInbox", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("shows Claude's notes and sends the edited reply only when asked", async () => {
    const fetchMock = serve([ticket({}), ticket({ id: 2, status: "sent", sentReply: "Elküldött válasz", decidedAt: "2026-12-12T20:00:00Z" })])
    render(<SupportInbox />)

    expect(await screen.findByText("Nem tudok hirdetést feladni.")).toBeInTheDocument()
    expect(screen.getByText("Sürgős")).toBeInTheDocument()
    expect(screen.getByText("A hirdetés mentése hibára fut.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Jóváhagyásra vár (1)" })).toHaveAttribute("aria-pressed", "true")

    const box = screen.getByLabelText("Válasz")
    fireEvent.change(box, { target: { value: "Szia!\nJavítottuk, próbáld újra." } })
    fireEvent.click(screen.getByRole("button", { name: "Válasz küldése" }))

    await waitFor(() => expect(screen.queryByLabelText("Válasz")).toBeNull())
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")!
    expect(JSON.parse(String(post[1]!.body))).toEqual({ id: 1, action: "send", reply: "Szia!\nJavítottuk, próbáld újra." })
    expect(screen.getByRole("button", { name: "Lezárt (2)" })).toBeInTheDocument()
  })

  it("explains when Claude is not switched on, and still lets you answer", async () => {
    serve([ticket({ status: "new", category: null, urgent: false, summary: null, operatorNote: null, draftReply: null })], false)
    render(<SupportInbox />)
    expect(await screen.findByText(/Claude még nincs bekapcsolva/)).toBeInTheDocument()
    expect(screen.getByText("Ehhez a visszajelzéshez nem készült vázlat.")).toBeInTheDocument()
    expect(screen.getByLabelText("Válasz")).toHaveValue("")
    expect(screen.queryByRole("button", { name: "Vázlat kérése" })).toBeNull()
  })

  it("offers only closing for anonymous feedback", async () => {
    serve([ticket({ feedback: { message: "Névtelen üzenet", pagePath: "/", email: null, createdAt: "2026-12-12T19:30:00Z" } })])
    render(<SupportInbox />)
    expect(await screen.findByText("Névtelen visszajelzés, ezért nem lehet válaszolni rá.")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Válasz küldése" })).toBeNull()
    expect(screen.getByRole("button", { name: "Lezárás válasz nélkül" })).toBeInTheDocument()
  })
})
