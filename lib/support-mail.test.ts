import { describe, expect, it } from "vitest"
import { helpText } from "@/lib/help-text"
import { renderSupportReply, SUPPORT_REPLY_SUBJECT } from "@/lib/support-mail"

describe("renderSupportReply", () => {
  const letter = renderSupportReply({
    reply: "Szia!\nKöszönjük, javítottuk a <hibát>.\nÜdv:\nA Matrózkereső csapata",
    original: "Nem megy a mentés & a kép",
    sentOn: "2026-12-12T19:30:00Z",
  })

  it("quotes what they wrote under the reply", () => {
    expect(letter.subject).toBe(SUPPORT_REPLY_SUBJECT)
    expect(letter.text).toBe("Szia!\nKöszönjük, javítottuk a <hibát>.\nÜdv:\nA Matrózkereső csapata\n\n---\nEzt írtad (2026. december 12.):\nNem megy a mentés & a kép")
  })

  it("escapes both texts in the HTML and uses the first real line as the preview", () => {
    expect(letter.html).toContain("javítottuk a &lt;hibát&gt;.")
    expect(letter.html).toContain("Nem megy a mentés &amp; a kép")
    expect(letter.html).toContain("Köszönjük, javítottuk a &lt;hibát&gt;.</div>")
  })
})

describe("helpText", () => {
  it("gives the help page as plain text, links with their full address", () => {
    const text = helpText("https://www.matrozkereso.com")
    expect(text).toContain("K: Hogyan hívom meg az egész csapatomat?")
    expect(text).toContain("A Szabad helyek (https://www.matrozkereso.com/bongeszes) oldalon nyiss meg egy hirdetést")
    expect(text).toContain("Kapitány vagyok:\n1. Regisztrálj, és vedd fel a hajódat.")
  })
})
