import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { search } = vi.hoisted(() => ({ search: { value: "" } }))
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search.value) }))

import { useDeepLinks } from "./use-deep-links"

const handlers = () => ({
  setActiveDashboardTab: vi.fn(),
  setSelectedId: vi.fn(),
  setTeamError: vi.fn(),
  openModal: vi.fn(),
  openListingModalFromEvent: vi.fn(),
  setExpandedEventId: vi.fn(),
  setIsNewEventModalOpen: vi.fn(),
  resetNewEventForm: vi.fn(),
  setIsInviteModalOpen: vi.fn(),
  setApplicantFilter: vi.fn(),
  openCrewBoatForm: vi.fn(),
})

const run = (query: string, hasBoat: boolean) => {
  search.value = query
  window.history.replaceState(null, "", `/kapitany-dashboard?${query}`)
  const props = handlers()
  renderHook(() =>
    useDeepLinks({ ...props, listings: [], events: [], hasBoat, boatLoading: false, initialTabResolvedRef: { current: false } } as unknown as Parameters<typeof useDeepLinks>[0]),
  )
  return props
}

beforeEach(() => {
  search.value = ""
})

describe("?hajo=uj mélylink", () => {
  it("hajó nélkül megnyitja a matróznak szóló hajófelvételt, és kiveszi a címből", () => {
    const props = run("hajo=uj", false)
    expect(props.openCrewBoatForm).toHaveBeenCalledTimes(1)
    expect(window.location.search).toBe("")
  })

  it("akinek már van hajója, annak nem nyit új hajót", () => {
    const props = run("hajo=uj", true)
    expect(props.openCrewBoatForm).not.toHaveBeenCalled()
    expect(props.openModal).not.toHaveBeenCalled()
  })

  it("hajó nélkül a többi mélylink továbbra sem csinál semmit", () => {
    const props = run("hirdetes=uj", false)
    expect(props.openModal).not.toHaveBeenCalled()
    expect(props.openCrewBoatForm).not.toHaveBeenCalled()
  })
})
