import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { RequireAuth } from "@/components/require-auth"

const replace = vi.fn()
const auth = vi.hoisted(() => ({ value: { status: "loading", user: null } as { status: "loading" | "ready"; user: { id: string } | null } }))

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }))
vi.mock("@/components/auth-provider", () => ({ useAuth: () => auth.value }))

describe("RequireAuth", () => {
  beforeEach(() => replace.mockClear())

  it("shows the page's own skeleton while the sign-in is being checked, not a loading text", () => {
    auth.value = { status: "loading", user: null }
    render(
      <RequireAuth fallback={<p>oldal-váz</p>}>
        <p>tartalom</p>
      </RequireAuth>,
    )

    expect(screen.getByText("oldal-váz")).toBeInTheDocument()
    expect(screen.queryByText("tartalom")).not.toBeInTheDocument()
    expect(screen.queryByText(/Betöltés\.\.\./)).not.toBeInTheDocument()
  })

  it("falls back to a generic page skeleton when the page gives none", () => {
    auth.value = { status: "loading", user: null }
    const { container } = render(
      <RequireAuth>
        <p>tartalom</p>
      </RequireAuth>,
    )

    expect(container.querySelector("[aria-busy='true']")).not.toBeNull()
    expect(screen.queryByText("tartalom")).not.toBeInTheDocument()
  })

  it("shows the content for a signed-in user and sends a guest away", () => {
    auth.value = { status: "ready", user: { id: "u1" } }
    const { rerender } = render(
      <RequireAuth fallback={<p>oldal-váz</p>}>
        <p>tartalom</p>
      </RequireAuth>,
    )
    expect(screen.getByText("tartalom")).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()

    auth.value = { status: "ready", user: null }
    rerender(
      <RequireAuth fallback={<p>oldal-váz</p>} redirectTo="/?auth=login">
        <p>tartalom</p>
      </RequireAuth>,
    )
    expect(replace).toHaveBeenCalledWith("/?auth=login")
  })
})
