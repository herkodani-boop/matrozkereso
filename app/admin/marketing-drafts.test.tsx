import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { MarketingDraftView } from "@/lib/marketing-types"
import { MarketingDrafts } from "./marketing-drafts"

const draft = (overrides: Partial<MarketingDraftView>): MarketingDraftView => ({
  id: 1,
  kind: "post",
  body: "A Szélvész matrózt keres a Kékszalagra.",
  suggestedAt: "2027-04-16T17:00:00Z",
  imageHint: "A hirdetés megosztási képe.",
  image: "listing:3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b",
  imageUrl: "https://test.matrozkereso.com/hirdetes/x/kep?v=1",
  link: "https://test.matrozkereso.com/hirdetes/x",
  checkNote: null,
  status: "vazlat",
  fbPostUrl: null,
  createdAt: "2027-04-14T18:00:00Z",
  decidedAt: null,
  ...overrides,
})

function serve(drafts: MarketingDraftView[], facebook: { ready: boolean; reason?: string } = { ready: true }, postReply: unknown = { ok: true }) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") return new Response(JSON.stringify(postReply))
    return new Response(JSON.stringify({ drafts, aiReady: true, facebook }))
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

const posts = (fetchMock: ReturnType<typeof serve>) => fetchMock.mock.calls.filter(([, init]) => init?.method === "POST").map(([, init]) => JSON.parse(String(init!.body)))

describe("MarketingDrafts", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("publishes the edited text only after the confirming click", async () => {
    const fetchMock = serve([draft({}), draft({ id: 2, status: "kiteve", decidedAt: "2027-04-10T18:00:00Z", fbPostUrl: "https://www.facebook.com/1/posts/2" })], { ready: true }, { ok: true, url: "https://www.facebook.com/1/posts/3" })
    render(<MarketingDrafts />)

    const box = await screen.findByLabelText("Szöveg")
    fireEvent.change(box, { target: { value: "Átírt poszt a Kékszalagról." } })
    fireEvent.click(screen.getByRole("button", { name: "Kiteszem" }))
    expect(posts(fetchMock)).toEqual([])
    expect(screen.getByText(/A poszt azonnal nyilvános lesz/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Igen, kiteszem" }))
    await waitFor(() => expect(screen.queryByLabelText("Szöveg")).toBeNull())
    expect(posts(fetchMock)).toEqual([{ id: 1, action: "publish", body: "Átírt poszt a Kékszalagról.", image: "listing:3f2b8c1e-9a4d-4e1f-8b2a-0c9d8e7f6a5b" }])
    expect(screen.getByRole("button", { name: "Kitett (2)" })).toBeInTheDocument()
  })

  it("disables Kiteszem and says why when the page token is missing", async () => {
    serve([draft({})], { ready: false, reason: "Hiányzik a Vercelből: META_PAGE_TOKEN, FB_PAGE_ID." })
    render(<MarketingDrafts />)
    expect(await screen.findByRole("button", { name: "Kiteszem" })).toBeDisabled()
    expect(screen.getByText(/A Kiteszem gomb le van tiltva: Hiányzik a Vercelből/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Másolás" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Kitettem" })).toBeEnabled()
  })

  it("copies the text with the link, and can leave out the image when marking it posted", async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    const fetchMock = serve([draft({})])
    render(<MarketingDrafts />)
    fireEvent.click(await screen.findByRole("button", { name: "Másolás" }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("A Szélvész matrózt keres a Kékszalagra.\n\n👉 https://test.matrozkereso.com/hirdetes/x"))

    fireEvent.click(screen.getByLabelText("A javasolt képpel"))
    fireEvent.click(screen.getByRole("button", { name: "Kitettem" }))
    await waitFor(() => expect(posts(fetchMock)).toEqual([{ id: 1, action: "mark_posted", body: "A Szélvész matrózt keres a Kékszalagra.", image: null }]))
  })

  it("shows a Reel idea without Kiteszem, with the number warning, and discards it", async () => {
    const fetchMock = serve([draft({ kind: "reel", image: null, imageUrl: null, link: null, checkNote: "Ellenőrizd: 900 nem szerepel Claude adatai között." })])
    render(<MarketingDrafts />)
    expect(await screen.findByText("Reel-ötlet")).toBeInTheDocument()
    expect(screen.getByText(/900 nem szerepel/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Kiteszem" })).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Elvetés" }))
    await waitFor(() => expect(screen.getByRole("button", { name: "Elvetett (1)" })).toBeInTheDocument())
    expect(posts(fetchMock)[0]).toMatchObject({ id: 1, action: "discard" })
  })
})
