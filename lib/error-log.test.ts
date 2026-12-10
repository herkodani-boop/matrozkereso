import { describe, expect, it } from "vitest"
import { describeConsoleError, groupErrors, maskPersonalData, toErrorRow } from "./error-log"

describe("error log", () => {
  it("hides addresses, phone numbers, tokens and personal links", () => {
    expect(maskPersonalData("Key (email)=(kiss.anna@pelda.hu) already exists")).toBe("Key (email)=([e-mail]) already exists")
    expect(maskPersonalData("tel: +36 30 123 4567, kód: 42")).toBe("tel: [telefon], kód: 42")
    expect(maskPersonalData("Bearer eyJhbGciOiJIUzI1NiJ9.abc.def")).toBe("Bearer [token]")
    expect(maskPersonalData("/valasz/AbC_123-xyz hiba")).toBe("/valasz/… hiba")
    expect(maskPersonalData("/jelentkezes/AbC_123-xyz hiba")).toBe("/jelentkezes/… hiba")
  })

  it("keeps the path but drops the query, and never saves an empty message", () => {
    expect(toErrorRow({ source: "browser", message: " ", pagePath: "/csapataim?hajo=1" })).toEqual({ source: "browser", message: "Ismeretlen hiba", detail: null, page_path: "/csapataim" })
  })

  it("turns console.error arguments into one readable line", () => {
    expect(describeConsoleError(["Hajó lekérdezési hiba:", { message: "timeout", code: "57014" }])).toEqual({ message: "Hajó lekérdezési hiba: timeout", detail: 'Hajó lekérdezési hiba:\n{"message":"timeout","code":"57014"}' })
  })

  it("groups the same error, most frequent first", () => {
    const row = (message: string, created_at: string) => ({ source: "server", message, page_path: "/a", created_at })
    expect(groupErrors([row("A", "2"), row("B", "1"), row("B", "3")]).map((group) => [group.message, group.count, group.lastAt])).toEqual([["B", 2, "3"], ["A", 1, "2"]])
  })
})
