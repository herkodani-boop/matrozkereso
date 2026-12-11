import { Component, useState, type ReactNode } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { installTranslateGuard } from "@/lib/translate-guard"

// A „Mégsem tudok menni” gomb mintája (components/event-details-modal.tsx): kattintásra az ikon töltésjelzőre vált,
// a felirat „Mentés...”-re.
function CancelButton() {
  const [busy, setBusy] = useState(false)
  return (
    <button type="button" onClick={() => setBusy(true)}>
      {busy ? <i data-testid="toltes" /> : <b data-testid="ikon" />}
      {busy ? "Mentés..." : "Mégsem tudok menni"}
    </button>
  )
}

class Boundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state: { error: string | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error: error.name }
  }

  render() {
    return this.state.error ? <p role="alert">{this.state.error}</p> : this.props.children
  }
}

function textNodes(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  return nodes.filter((node) => node.nodeValue?.trim())
}

// Ahogy a Chrome fordítója: minden szöveges csomópont helyére <font><font>fordítás</font></font> kerül.
function translate(root: Node) {
  for (const node of textNodes(root)) {
    const outer = document.createElement("font")
    const inner = document.createElement("font")
    inner.textContent = "I can't make it"
    outer.append(inner)
    node.parentNode?.replaceChild(outer, node)
  }
}

let uninstall = () => {}

afterEach(() => {
  uninstall()
  uninstall = () => {}
  vi.restoreAllMocks()
})

describe("fordítóvédelem", () => {
  it("védelem nélkül a lefordított gomb kattintásra összeomlik: ezt védjük ki", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const { container } = render(<Boundary><CancelButton /></Boundary>)
    translate(container)
    fireEvent.click(screen.getByRole("button"))
    expect(screen.getByRole("alert")).toHaveTextContent("NotFoundError")
  })

  it("védelemmel a lefordított gomb működik, és megjelenik a töltésjelző", () => {
    uninstall = installTranslateGuard()
    const { container } = render(<Boundary><CancelButton /></Boundary>)
    translate(container)
    fireEvent.click(screen.getByRole("button"))
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByTestId("toltes")).toBeInTheDocument()
    expect(screen.queryByTestId("ikon")).not.toBeInTheDocument()
  })

  it("ha a bővítmény a helyén csomagolja be a szöveget, a csomagoló elé szúr", () => {
    uninstall = installTranslateGuard()
    const { container } = render(<CancelButton />)
    const button = screen.getByRole("button")
    for (const node of textNodes(container)) {
      const wrapper = document.createElement("font")
      node.parentNode?.insertBefore(wrapper, node)
      wrapper.append(node)
    }
    fireEvent.click(button)
    expect(button.firstElementChild).toBe(screen.getByTestId("toltes"))
    expect(button.textContent).toBe("Mentés...")
  })

  it("kétszer telepítve sem csomagol duplán, és a visszavonás visszaállítja az eredetit", () => {
    const removeChild = Node.prototype.removeChild
    uninstall = installTranslateGuard()
    const second = installTranslateGuard()
    second()
    expect(Node.prototype.removeChild).not.toBe(removeChild)
    uninstall()
    uninstall = () => {}
    expect(Node.prototype.removeChild).toBe(removeChild)
  })
})
