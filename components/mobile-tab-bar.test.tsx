import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { House, LogIn, Search, Users } from "lucide-react"
import { MobileTabBar, type MobileTab } from "@/components/mobile-tab-bar"

const home: MobileTab = { key: "home", label: "Kezdőlap", icon: House, href: "/", active: true }
const browse: MobileTab = { key: "browse", label: "Szabad helyek", shortLabel: "Helyek", icon: Search, href: "/bongeszes" }

describe("MobileTabBar", () => {
  it("shows every tab as a link, the current one marked, and only below the sm breakpoint", () => {
    render(<MobileTabBar ready tabs={[home, browse]} />)

    const nav = screen.getByRole("navigation", { name: "Fő navigáció" })
    expect(nav).toHaveClass("sm:hidden", "fixed", "bottom-0")
    expect(within(nav).getByRole("link", { name: "Kezdőlap" })).toHaveAttribute("aria-current", "page")
    expect(within(nav).getByRole("link", { name: "Szabad helyek" })).not.toHaveAttribute("aria-current")
  })

  it("shows the short label but keeps the full one for screen readers", () => {
    render(<MobileTabBar ready tabs={[home, browse]} />)

    const link = screen.getByRole("link", { name: "Szabad helyek" })
    expect(link).toHaveTextContent("Helyek")
    expect(link).not.toHaveTextContent("Szabad helyek")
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
    expect(nav.firstElementChild).toHaveClass("invisible", "h-14")
    expect(nav.firstElementChild).toHaveAttribute("aria-hidden", "true")
  })
})
