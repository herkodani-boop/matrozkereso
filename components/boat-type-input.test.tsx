import { useState } from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// A hajóosztályok listáját a modul oldalbetöltésenként egyszer kéri le: minden próba friss modult kap.
async function renderField(onSubmit?: (value: string) => void) {
  const { BoatTypeInput } = await import("@/components/boat-type-input")
  function Field() {
    const [value, setValue] = useState("")
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit?.(value)
        }}
      >
        <label htmlFor="boat-type">Hajó típusa / Hajóosztály</label>
        <BoatTypeInput id="boat-type" value={value} onValueChange={setValue} />
      </form>
    )
  }
  render(<Field />)
  return screen.getByLabelText("Hajó típusa / Hajóosztály")
}

// Valódi gépelés: a mező a beillesztést és az automatikus kitöltést (inputType nélkül) nem tekinti gépelésnek.
function typeInto(input: HTMLElement, value: string) {
  fireEvent.input(input, { target: { value }, inputType: "insertText" })
}

describe("BoatTypeInput", () => {
  beforeEach(() => {
    vi.resetModules()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("offers the race calendar's boat classes while typing and fills in the chosen one", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ classes: ["J24", "70-es cirkáló", "Elliott 770"] })))
    vi.stubGlobal("fetch", fetchMock)
    const input = await renderField()

    typeInto(input, "7")
    const option = await screen.findByRole("option", { name: "70-es cirkáló" })
    expect(screen.getAllByRole("option").map((item) => item.textContent)).toEqual(["70-es cirkáló", "Elliott 770"])
    fireEvent.click(option)

    await waitFor(() => expect(input).toHaveValue("70-es cirkáló"))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith("/api/boat-classes")
  })

  it("keeps working as a plain text field when the classes cannot be loaded, and retries on focus", async () => {
    const fetchMock = vi.fn(async () => new Response("hiba", { status: 500 }))
    vi.stubGlobal("fetch", fetchMock)
    const onSubmit = vi.fn()
    const input = await renderField(onSubmit)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    typeInto(input, "70")
    fireEvent.submit(input.closest("form")!)
    expect(onSubmit).toHaveBeenCalledWith("70")
    expect(screen.queryByRole("option")).toBeNull()

    fireEvent.focus(input)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  })
})
