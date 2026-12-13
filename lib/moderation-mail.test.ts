import { describe, expect, it } from "vitest"
import { MODERATION_PATH, renderModerationNotice, renderOwnerNotice } from "@/lib/moderation-mail"

describe("renderModerationNotice", () => {
  const letter = renderModerationNotice({
    kindLabel: "Hirdetés",
    content: { title: "Kékszalag", text: "Cím: Kékszalag\nKapitányi megjegyzés: Utald el előre <a 50 ezret>" },
    verdict: { categories: ["csalas", "elerhetoseg"], reason: "Előre utalást kér." },
    action: "held",
  })

  it("names the content, the reasons and what already happened to it", () => {
    expect(letter.subject).toBe("Moderálás: hirdetés – Kékszalag")
    expect(letter.text).toContain("Claude gyanúsnak találta: hirdetés (csalásgyanú, elérhetőség a szövegben).")
    expect(letter.text).toContain("A hirdetést elrejtettük, amíg döntesz.")
    expect(letter.text).toContain(MODERATION_PATH)
  })

  it("quotes the text safely in the HTML", () => {
    expect(letter.html).toContain("Utald el előre &lt;a 50 ezret&gt;")
    expect(letter.html).not.toContain("<a 50 ezret>")
  })

  it("gives the image address when the flag is about a picture", () => {
    const image = renderModerationNotice({ kindLabel: "Profilkép", content: { title: "Kovács Bence", imageUrl: "https://pelda.hu/kep.jpg" }, verdict: { categories: ["szexualis"], reason: "Meztelen alak." }, action: "image_removed" })
    expect(image.text).toContain("https://pelda.hu/kep.jpg")
    expect(image.text).toContain("A képet töröltük.")
  })

  it("says a phone number was on the picture, not in a text", () => {
    const image = renderModerationNotice({ kindLabel: "Profilkép", content: { title: "Kiss Anna", imageUrl: "https://pelda.hu/kep.jpg" }, verdict: { categories: ["elerhetoseg"], reason: "Telefonszám a képen." }, action: "none" })
    expect(image.text).toContain("profilkép (elérhetőség a képen)")
  })
})

describe("renderOwnerNotice", () => {
  it("tells a captain by first name that the listing is hidden until we decide", () => {
    const letter = renderOwnerNotice({ kind: "listing", name: "Kovács Bence", title: "Kékszalag", action: "held" })
    expect(letter.subject).toBe("A hirdetésedet ellenőrizzük: Kékszalag")
    expect(letter.text.startsWith("Szia Bence!")).toBe(true)
    expect(letter.text).toContain("nem látszik a Szabad helyek között")
    expect(letter.text).toContain("válaszolj erre a levélre")
  })

  it("explains a removed boat photo or profile picture", () => {
    expect(renderOwnerNotice({ kind: "boat_image", name: null, title: "Sirocco", action: "image_removed" }).subject).toBe("A hajód képét töröltük: Sirocco")
    const avatar = renderOwnerNotice({ kind: "avatar", name: "  ", title: "Profil", action: "image_removed" })
    expect(avatar.subject).toBe("A profilképedet töröltük")
    expect(avatar.text.startsWith("Szia!")).toBe(true)
  })
})
