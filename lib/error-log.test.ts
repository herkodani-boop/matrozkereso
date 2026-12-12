import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { describeConsoleError, groupErrors, isRuntimeWarning, maskPersonalData, sendOperatorReport, toErrorRow } from "./error-log"

const mailer = vi.hoisted(() => ({ sendMails: vi.fn(async (messages: unknown[]) => messages.map(() => true)) }))
vi.mock("@/lib/mailer", () => mailer)

// Üres hibanapló, visszajelzések és bejelentések nélkül.
function quietClient() {
  const query: Record<string, unknown> = {}
  for (const method of ["select", "gte", "order", "limit", "eq"]) query[method] = () => query
  query.then = (resolve: (value: unknown) => void) => resolve({ data: [], count: 0, error: null })
  return { from: () => query } as unknown as SupabaseClient
}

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

  it("a Node.js figyelmeztetései nem hibák, a valódi hibák viszont igen", () => {
    // Az éles szerver 2026-12-12-én naponta többször is ezt írta.
    expect(isRuntimeWarning(["(node:7) ExperimentalWarning: vm.USE_MAIN_CONTEXT_DEFAULT_LOADER is an experimental feature and might change at any time\n(Use `node --trace-warnings ...` to show where the warning was created)"])).toBe(true)
    expect(isRuntimeWarning(["(node:8) [DEP0040] DeprecationWarning: The `punycode` module is deprecated."])).toBe(true)
    expect(isRuntimeWarning(["Profil létrehozási hiba:", { message: "timeout" }])).toBe(false)
    expect(isRuntimeWarning(["A hiba: (node:7) ExperimentalWarning: idézet egy üzenetben"])).toBe(false)
    expect(isRuntimeWarning([new Error("(node:7) ExperimentalWarning: nem szöveg")])).toBe(false)
    expect(isRuntimeWarning([])).toBe(false)
  })

  it("groups the same error, most frequent first", () => {
    const row = (message: string, created_at: string) => ({ source: "server", message, page_path: "/a", created_at })
    expect(groupErrors([row("A", "2"), row("B", "1"), row("B", "3")]).map((group) => [group.message, group.count, group.lastAt])).toEqual([["B", 2, "3"], ["A", 1, "2"]])
  })
})

describe("sendOperatorReport", () => {
  it("csendes napon nem ír", async () => {
    mailer.sendMails.mockClear()
    expect(await sendOperatorReport(quietClient(), "2026-12-10T16:00:00.000Z")).toEqual({ errors: 0, feedback: 0, reports: 0, warnings: 0 })
    expect(mailer.sendMails).not.toHaveBeenCalled()
  })

  it("a napi futás figyelmeztetéséről akkor is ír, ha más nincs", async () => {
    mailer.sendMails.mockClear()
    const warning = "A 2027. évi versenynaptár letöltése nem sikerült (HTTP 503). A kapitányok addig a mentett példányt látják (december 10., 176 verseny)."

    expect(await sendOperatorReport(quietClient(), "2026-12-10T16:00:00.000Z", [warning])).toEqual({ errors: 0, feedback: 0, reports: 0, warnings: 1, ai: false })
    const [message] = mailer.sendMails.mock.calls[0][0] as { subject: string; html: string; text: string }[]
    expect(message.subject).toBe("Matrózkereső napi jelentés: 1 figyelmeztetés")
    expect(message.text).toBe(`Figyelmeztetések (1)\n\n${warning}`)
    expect(message.html).toContain("<strong>A 2027. évi versenynaptár letöltése nem sikerült")
    expect(message.html).not.toContain("<br><span")
  })

  it("szól, ha ügyfélszolgálati válasz vár jóváhagyásra", async () => {
    mailer.sendMails.mockClear()
    expect(await sendOperatorReport(quietClient(), "2026-12-10T16:00:00.000Z", [], undefined, 2)).toEqual({ errors: 0, feedback: 0, reports: 0, warnings: 0, ai: false })
    const [message] = mailer.sendMails.mock.calls[0][0] as { subject: string; text: string }[]
    expect(message.subject).toBe("Matrózkereső napi jelentés: 2 válasz jóváhagyásra")
    expect(message.text).toContain("Ügyfélszolgálat (2)\n\n2 válaszvázlat vár jóváhagyásra.\nJóváhagyás: ")
    expect(message.text).toContain("/admin?terulet=ugyfelszolgalat")
  })
})
