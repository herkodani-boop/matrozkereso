import { afterEach, describe, expect, it, vi } from "vitest"
import { handleBackButton } from "@/components/native-app-bridge"

// A jsdom nem számol elrendezést; a látható elemnek legyen egy téglalapja.
function visible(element: HTMLElement) {
  element.getClientRects = () => [new DOMRect(0, 0, 100, 100)] as unknown as DOMRectList
  return element
}

afterEach(() => {
  document.body.innerHTML = ""
})

describe("handleBackButton", () => {
  it("closes an open dialog first, then goes back", () => {
    const dialog = visible(document.createElement("div"))
    dialog.setAttribute("role", "dialog")
    document.body.append(dialog)
    const escapes = vi.fn()
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        escapes()
        dialog.remove()
      }
    })
    const actions = { back: vi.fn(), minimize: vi.fn() }

    handleBackButton(true, actions)
    expect(escapes).toHaveBeenCalledTimes(1)
    expect(actions.back).not.toHaveBeenCalled()

    handleBackButton(true, actions)
    expect(actions.back).toHaveBeenCalledTimes(1)
  })

  it("goes back anyway if the overlay ignores Escape", () => {
    const menu = visible(document.createElement("div"))
    menu.setAttribute("role", "menu")
    document.body.append(menu)
    const actions = { back: vi.fn(), minimize: vi.fn() }

    handleBackButton(true, actions)
    expect(actions.back).not.toHaveBeenCalled()
    handleBackButton(true, actions)
    expect(actions.back).toHaveBeenCalledTimes(1)
  })

  it("ignores hidden and closing overlays", () => {
    const closing = visible(document.createElement("div"))
    closing.setAttribute("role", "dialog")
    closing.setAttribute("data-closed", "")
    const hidden = document.createElement("div")
    hidden.setAttribute("role", "listbox")
    document.body.append(closing, hidden)
    const actions = { back: vi.fn(), minimize: vi.fn() }

    handleBackButton(true, actions)
    expect(actions.back).toHaveBeenCalledTimes(1)
  })

  it("puts the app in the background on the first page", () => {
    const actions = { back: vi.fn(), minimize: vi.fn() }
    handleBackButton(false, actions)
    expect(actions.minimize).toHaveBeenCalledTimes(1)
    expect(actions.back).not.toHaveBeenCalled()
  })
})
