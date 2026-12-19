import { beforeEach, describe, expect, it } from "vitest"
import { renderHook } from "@testing-library/react"
import { rememberHomeKind } from "@/lib/home-kind"
import { parseTeamsShape, rememberTeamsShape, useTeamsShape } from "@/lib/teams-shape"

describe("teams shape memory", () => {
  beforeEach(() => window.localStorage.clear())

  it("starts from one team, own when the browser last saw the captain home", () => {
    expect(renderHook(() => useTeamsShape()).result.current).toEqual({ count: "one", own: true })
    rememberHomeKind("crew")
    expect(renderHook(() => useTeamsShape()).result.current).toEqual({ count: "one", own: false })
    rememberHomeKind("newcomer")
    expect(renderHook(() => useTeamsShape()).result.current).toEqual({ count: "none", own: false })
  })

  it("takes the shape of the page seen last", () => {
    rememberTeamsShape({ count: "none", own: false })
    expect(renderHook(() => useTeamsShape()).result.current).toEqual({ count: "none", own: false })
    rememberTeamsShape({ count: "many", own: true })
    expect(renderHook(() => useTeamsShape()).result.current).toEqual({ count: "many", own: true })
  })

  it("ignores a stored value it does not know", () => {
    window.localStorage.setItem("matrozkereso:teams-shape", "admin")
    expect(parseTeamsShape("admin")).toBeNull()
    expect(renderHook(() => useTeamsShape()).result.current.count).toBe("one")
  })
})
