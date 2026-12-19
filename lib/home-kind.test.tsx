import { beforeEach, describe, expect, it } from "vitest"
import { renderHook } from "@testing-library/react"
import { rememberHomeKind, useHomeKind } from "@/lib/home-kind"

describe("home kind memory", () => {
  beforeEach(() => window.localStorage.clear())

  it("uses the captain shape until the browser has seen a home page", () => {
    expect(renderHook(() => useHomeKind()).result.current).toBe("captain")
  })

  it("takes the shape of the home page seen last", () => {
    rememberHomeKind("crew")
    expect(renderHook(() => useHomeKind()).result.current).toBe("crew")
  })

  it("knows the newcomer shape of a crew member without team or application", () => {
    rememberHomeKind("newcomer")
    expect(renderHook(() => useHomeKind()).result.current).toBe("newcomer")
  })

  it("ignores a stored value it does not know", () => {
    window.localStorage.setItem("matrozkereso:home-kind", "admin")
    expect(renderHook(() => useHomeKind()).result.current).toBe("captain")
  })
})
