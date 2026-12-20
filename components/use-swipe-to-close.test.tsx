import { act, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { isSheetDrag, releaseVelocity, shouldCloseSheet, useSwipeToClose } from "@/components/use-swipe-to-close"

describe("shouldCloseSheet", () => {
  it("messzire húzva bezár, rövid húzásra visszaugrik", () => {
    expect(shouldCloseSheet(130, 0, 600)).toBe(true)
    expect(shouldCloseSheet(60, 0.1, 600)).toBe(false)
  })

  it("alacsony lapnál a magasság negyede is elég", () => {
    expect(shouldCloseSheet(80, 0, 300)).toBe(true)
    expect(shouldCloseSheet(60, 0, 300)).toBe(false)
  })

  it("gyors pöccintésre rövid úton is bezár, de egy rándulásra nem", () => {
    expect(shouldCloseSheet(40, 0.5, 600)).toBe(true)
    expect(shouldCloseSheet(40, 0.3, 600)).toBe(false)
    expect(shouldCloseSheet(10, 2, 600)).toBe(false)
  })

  it("felfelé húzásra soha nem zár", () => {
    expect(shouldCloseSheet(-200, -3, 600)).toBe(false)
  })
})

describe("isSheetDrag", () => {
  it("lefelé és kissé ferdén húzva a lapot viszi, felfelé és oldalra nem", () => {
    expect(isSheetDrag(0, 3)).toBe(true)
    expect(isSheetDrag(2, 1)).toBe(true)
    expect(isSheetDrag(0, -3)).toBe(false)
    expect(isSheetDrag(8, 2)).toBe(false)
  })
})

describe("releaseVelocity", () => {
  it("az utolsó 100 ezredmásodpercből számol", () => {
    const samples = [
      { y: 0, t: 0 },
      { y: 10, t: 200 },
      { y: 40, t: 250 },
      { y: 90, t: 300 },
    ]
    expect(releaseVelocity(samples)).toBeCloseTo(0.8)
    expect(releaseVelocity([])).toBe(0)
    expect(releaseVelocity([{ y: 5, t: 10 }])).toBe(0)
  })
})

// A jsdom nem számol elrendezést, ezért a lap magasságát mi adjuk meg.
function Sheet({ onClose }: { onClose: () => void }) {
  const ref = useSwipeToClose(onClose)
  return (
    <div
      ref={(node) => {
        if (node) node.getBoundingClientRect = () => ({ height: 400 }) as DOMRect
        return ref(node)
      }}
      data-testid="sheet"
    >
      <button type="button">Profilom</button>
    </div>
  )
}

function touch(target: Element, type: string, y: number | null, timeStamp: number) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const touches = y === null ? [] : [{ clientX: 100, clientY: y }]
  Object.defineProperty(event, "touches", { value: touches })
  Object.defineProperty(event, "timeStamp", { value: timeStamp })
  act(() => {
    target.dispatchEvent(event)
  })
  return event
}

function drag(target: Element, path: number[], step = 16) {
  touch(target, "touchstart", path[0], 0)
  const moves = path.slice(1).map((y, index) => touch(target, "touchmove", y, (index + 1) * step))
  touch(target, "touchend", null, path.length * step)
  return moves
}

describe("useSwipeToClose", () => {
  let phone = true

  beforeEach(() => {
    phone = true
    vi.useFakeTimers()
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width") ? phone : false }))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("telefonon lefelé húzva bezárja a lapot, és a húzás alatt a lap nem görget", () => {
    const onClose = vi.fn()
    const { getByTestId } = render(<Sheet onClose={onClose} />)
    const sheet = getByTestId("sheet")

    const moves = drag(getByTestId("sheet").querySelector("button")!, [500, 540, 600, 660])
    expect(moves.every((event) => event.defaultPrevented)).toBe(true)
    expect(sheet.style.transform).toBe("translateY(100%)")
    expect(onClose).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("rövid, lassú húzás után visszaugrik és nyitva marad", () => {
    const onClose = vi.fn()
    const { getByTestId } = render(<Sheet onClose={onClose} />)
    const sheet = getByTestId("sheet")

    drag(sheet, [500, 505, 510, 515], 120)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(onClose).not.toHaveBeenCalled()
    expect(sheet.style.transform).toBe("")
  })

  it("felfelé húzva a tartalomé a mozdulat", () => {
    const onClose = vi.fn()
    const { getByTestId } = render(<Sheet onClose={onClose} />)

    const moves = drag(getByTestId("sheet"), [500, 450, 380, 300])
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(moves.some((event) => event.defaultPrevented)).toBe(false)
    expect(onClose).not.toHaveBeenCalled()
  })

  it("ha a bezárást elutasítják, a lap visszajön a helyére", () => {
    const { getByTestId } = render(<Sheet onClose={() => {}} />)
    const sheet = getByTestId("sheet")

    drag(sheet, [500, 560, 640, 720])
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(sheet.style.transform).toBe("")
    expect(sheet.style.getPropertyValue("--tw-exit-translate-y")).toBe("")
  })

  it("gépes szélességen nem mozdítja a lenyíló menüt", () => {
    phone = false
    const onClose = vi.fn()
    const { getByTestId } = render(<Sheet onClose={onClose} />)
    const sheet = getByTestId("sheet")

    const moves = drag(sheet, [500, 560, 640, 720])
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(moves.some((event) => event.defaultPrevented)).toBe(false)
    expect(sheet.style.transform).toBe("")
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe("DialogContent sheet", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width") }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function SheetDialog({ swipeToClose, onOpenChange }: { swipeToClose?: boolean; onOpenChange: (open: boolean) => void }) {
    return (
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent sheet swipeToClose={swipeToClose} showCloseButton={false}>
          <DialogTitle>Jelentkezés</DialogTitle>
        </DialogContent>
      </Dialog>
    )
  }

  it("lehúzva a hívó onOpenChange-én át zár, mint az X", async () => {
    const onOpenChange = vi.fn()
    render(<SheetDialog onOpenChange={onOpenChange} />)
    const popup = await screen.findByRole("dialog")

    drag(popup, [500, 560, 640, 720])
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything()))
  })

  it("swipeToClose={false} mellett a húzás nem zár", async () => {
    const onOpenChange = vi.fn()
    render(<SheetDialog swipeToClose={false} onOpenChange={onOpenChange} />)
    const popup = await screen.findByRole("dialog")

    // A mozdulatot az ablak görgetésvédelme (use-touch-scroll-guard) megállíthatja, hogy a háttér ne mozogjon; a lap viszont
    // nem követi az ujjat, és nem zár.
    drag(popup, [500, 560, 640, 720])
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(popup.style.transform).toBe("")
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
