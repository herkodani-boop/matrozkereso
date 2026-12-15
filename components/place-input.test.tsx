import { useState } from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { PlaceInput } from "@/components/place-input"

function renderField(onSubmit?: (value: string) => void) {
  function Field() {
    const [value, setValue] = useState("")
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit?.(value)
        }}
      >
        <label htmlFor="place">Helyszín</label>
        <PlaceInput id="place" value={value} onValueChange={setValue} />
      </form>
    )
  }
  render(<Field />)
  return screen.getByLabelText("Helyszín")
}

// Valódi gépelés: a mező a beillesztést és az automatikus kitöltést (inputType nélkül) nem tekinti gépelésnek.
function typeInto(input: HTMLElement, value: string) {
  fireEvent.input(input, { target: { value }, inputType: "insertText" })
}

describe("PlaceInput", () => {
  it("offers settlements and harbors while typing and fills in the chosen one", async () => {
    const input = renderField()

    typeInto(input, "füre")
    const option = await screen.findByRole("option", { name: "Balatonfüred, BYC" })
    expect(screen.getAllByRole("option").map((item) => item.textContent)).toContain("Balatonfüred")
    fireEvent.click(option)

    await waitFor(() => expect(input).toHaveValue("Balatonfüred, BYC"))
  })

  it("stays a free text field: unknown places are kept as typed", async () => {
    const onSubmit = vi.fn()
    const input = renderField(onSubmit)

    typeInto(input, "Pécsi tanya")
    fireEvent.submit(input.closest("form")!)
    expect(onSubmit).toHaveBeenCalledWith("Pécsi tanya")
    expect(screen.queryByRole("option")).toBeNull()
  })
})
