import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { House, LogIn, Search, Users } from "lucide-react"
import { MobileTabBar, type MobileTab } from "@/components/mobile-tab-bar"

const home: MobileTab = { key: "home", label: "Kezdőlap", icon: House, href: "/", active: true }
const browse: MobileTab = { key: "browse", label: "Szabad helyek", shortLabel: "Helyek", icon: Search, href: "/bongeszes" }

// A jsdom nem tud lapot váltani: a linkre koppintás ne zajongjon ("navigation not implemented").
const blockNavigation = (event: Event) => event.preventDefault()
beforeEach(() => document.addEventListener("click", blockNavigation))
afterEach(() => document.removeEventListener("click", blockNavigation))

describe("MobileTabBar", () => {
  it("shows every tab as a link, the current one marked, and only below the sm breakpoint", () => {
    render(<MobileTabBar ready tabs={[home, browse]} />)

    const nav = screen.getByRole("navigation", { name: "Fő navigáció" })
    expect(nav).toHaveClass("sm:hidden", "fixed", "tab-bar-glass", "rounded-full")
    expect(within(nav).getByRole("link", { name: "Kezdőlap" })).toHaveAttribute("aria-current", "page")
    expect(within(nav).getByRole("link", { name: "Szabad helyek" })).not.toHaveAttribute("aria-current")
  })

  it("shows the short label but keeps the full one for screen readers", () => {
    render(<MobileTabBar ready tabs={[home, browse]} />)

    const link = screen.getByRole("link", { name: "Szabad helyek" })
    expect(link).toHaveTextContent("Helyek")
    expect(link).not.toHaveTextContent("Szabad helyek")
  })

  it("offers a narrow-phone label next to the full one, without changing what screen readers hear", () => {
    render(<MobileTabBar ready tabs={[home, { ...browse, shortLabel: undefined, narrowLabel: "Helyek" }]} />)

    const link = screen.getByRole("link", { name: "Szabad helyek" })
    expect(link).toHaveTextContent("Szabad helyek")
    expect(link.querySelector('[aria-hidden="true"].min-\\[380px\\]\\:hidden')).toHaveTextContent("Helyek")
  })

  it("shows the waiting count on the tab, readable aloud", () => {
    render(<MobileTabBar ready tabs={[{ key: "teams", label: "Csapataim", icon: Users, href: "/csapataim", badge: 3 }]} />)

    expect(screen.getByRole("link", { name: "Csapataim" })).toHaveTextContent("3 válaszra vár")
  })

  it("makes a tab without a link a button that runs its action, and a menu tab announces its state", () => {
    const login = vi.fn()
    const menu = vi.fn()
    const { rerender } = render(
      <MobileTabBar
        ready
        tabs={[
          { key: "login", label: "Belépés", icon: LogIn, accent: true, onClick: login },
          { key: "profile", label: "Profilom", icon: Users, popup: { open: false }, onClick: menu },
        ]}
      />,
    )

    fireEvent.click(screen.getByRole("button", { name: "Belépés" }))
    expect(login).toHaveBeenCalledTimes(1)
    const profile = screen.getByRole("button", { name: "Profilom" })
    expect(profile).toHaveAttribute("aria-haspopup", "menu")
    expect(profile).toHaveAttribute("aria-expanded", "false")

    fireEvent.click(profile)
    expect(menu).toHaveBeenCalledTimes(1)
    rerender(<MobileTabBar ready tabs={[{ key: "profile", label: "Profilom", icon: Users, popup: { open: true }, onClick: menu, active: true }]} />)
    expect(screen.getByRole("button", { name: "Profilom" })).toHaveAttribute("aria-expanded", "true")
  })

  it("keeps its place but hides the buttons until we know who is signed in", () => {
    render(<MobileTabBar ready={false} tabs={[home, browse]} />)

    const nav = screen.getByRole("navigation", { name: "Fő navigáció" })
    expect(nav.firstElementChild).toHaveClass("invisible", "h-full")
    expect(nav.firstElementChild).toHaveAttribute("aria-hidden", "true")
  })

  it("slides the highlight capsule under the active tab, and hides it when no tab is active", () => {
    const { rerender } = render(<MobileTabBar ready tabs={[home, browse]} />)
    const pill = () => document.querySelector<HTMLElement>("[data-tab-pill]")!

    expect(pill().style.width).toBe("50%")
    expect(pill().style.transform).toBe("translateX(0%)")
    fireEvent.click(screen.getByRole("link", { name: "Szabad helyek" }))
    expect(pill().style.transform).toBe("translateX(100%)")

    rerender(<MobileTabBar ready tabs={[{ ...home, active: false }, browse]} />)
    expect(pill().style.opacity).toBe("0")
  })

  it("gives the sign-in button its own filled capsule instead of the sliding one", () => {
    render(<MobileTabBar ready tabs={[home, { key: "login", label: "Belépés", icon: LogIn, accent: true, onClick: vi.fn() }]} />)

    expect(screen.getByRole("button", { name: "Belépés" }).querySelector(".bg-brand")).not.toBeNull()
  })
  it("moves the active mark to the tapped tab at once, before the new page has arrived, and lets go of the old one", () => {
    render(<MobileTabBar ready tabs={[home, browse]} />)

    fireEvent.click(screen.getByRole("link", { name: "Szabad helyek" }))
    expect(screen.getByRole("link", { name: "Szabad helyek" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Kezdőlap" })).not.toHaveAttribute("aria-current")
  })

  it("follows the real route again once the new page has arrived", () => {
    const { rerender } = render(<MobileTabBar ready tabs={[home, browse]} />)
    fireEvent.click(screen.getByRole("link", { name: "Szabad helyek" }))

    rerender(<MobileTabBar ready tabs={[{ ...home, active: false }, { ...browse, active: true }]} />)
    expect(screen.getByRole("link", { name: "Szabad helyek" })).toHaveAttribute("aria-current", "page")
    // Ha később a Kezdőlap lesz az aktív, a régi függő jelzés már nem számít.
    rerender(<MobileTabBar ready tabs={[home, browse]} />)
    expect(screen.getByRole("link", { name: "Kezdőlap" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Szabad helyek" })).not.toHaveAttribute("aria-current")
  })

  it("does not mark a tab that was opened in a new tab with Ctrl-click", () => {
    render(<MobileTabBar ready tabs={[home, browse]} />)

    fireEvent.click(screen.getByRole("link", { name: "Szabad helyek" }), { ctrlKey: true })
    expect(screen.getByRole("link", { name: "Kezdőlap" })).toHaveAttribute("aria-current", "page")
  })
})
