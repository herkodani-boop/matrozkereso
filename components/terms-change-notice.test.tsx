import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import AszfPage from "@/app/aszf/page"
import { isTermsChangeInForce } from "@/lib/terms-change"
import { TermsChangeNotice } from "./terms-change-notice"

const OLD_TEXT = /Jelentkezéskor a kapitány látja a jelentkező profiladatait és elérhetőségét/
const NEW_TEXT = /Ha elfogadja, megkapja a jelentkező telefonszámát és e-mail-címét/
const at = (iso: string) => vi.setSystemTime(new Date(iso))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  window.localStorage.clear()
})
afterEach(() => vi.useRealTimers())

describe("az ÁSZF meghirdetett módosítása", () => {
  it("magyar idő szerint január 8-án éjfélkor lép életbe", () => {
    expect(isTermsChangeInForce(Date.parse("2027-01-07T22:59:59Z"))).toBe(false)
    expect(isTermsChangeInForce(Date.parse("2027-01-07T23:00:00Z"))).toBe(true)
  })

  it("a csík addig látszik, és bezárva nem jön vissza", () => {
    at("2026-12-28T10:00:00Z")
    const first = render(<TermsChangeNotice />)
    expect(screen.getByRole("link", { name: "Részletek" })).toHaveAttribute("href", "/aszf#valtozas")
    fireEvent.click(screen.getByRole("button", { name: /bezárása/ }))
    expect(screen.queryByText(/módosul az ÁSZF/)).toBeNull()
    first.unmount()
    render(<TermsChangeNotice />)
    expect(screen.queryByText(/módosul az ÁSZF/)).toBeNull()
  })

  it("a hatálybalépés után a csík nem látszik", () => {
    at("2027-01-08T08:00:00Z")
    render(<TermsChangeNotice />)
    expect(screen.queryByText(/módosul az ÁSZF/)).toBeNull()
  })

  it("az ÁSZF oldala előtte a régi és az új szöveget is mutatja, utána csak az újat", () => {
    at("2026-12-28T10:00:00Z")
    const before = render(<AszfPage />)
    expect(screen.getByText("Hatályos: 2026.12.15.")).toBeInTheDocument()
    expect(screen.getByText(OLD_TEXT)).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Változás 2027. január 8-tól" }).parentElement).toHaveTextContent(NEW_TEXT)
    before.unmount()

    at("2027-01-08T08:00:00Z")
    render(<AszfPage />)
    expect(screen.getByText("Hatályos: 2027.01.08.")).toBeInTheDocument()
    expect(screen.queryByText(OLD_TEXT)).toBeNull()
    expect(screen.getAllByText(NEW_TEXT)).toHaveLength(1)
    expect(screen.queryByRole("heading", { name: "Változás 2027. január 8-tól" })).toBeNull()
  })
})
