import { describe, expect, it } from "vitest"
import { renderReportNotice, renderUserReportNotice } from "./report-notice"

const notice = {
  listing: { id: "f08f7baf-1c2d-4e5f-8a9b-0c1d2e3f4a5b", title: "Balatoni Évadnyitó", boatName: "Sirocco" },
  reason: "valotlan",
  details: "Nincs is ilyen <hajó>.",
  reporterName: "Kiss Anna",
  pending: 3,
}

describe("renderReportNotice", () => {
  it("names the listing, the reason and the reporter, and links to the review", () => {
    const letter = renderReportNotice(notice)
    expect(letter.subject).toBe("Új bejelentés: Balatoni Évadnyitó")
    expect(letter.text).toContain("Kiss Anna bejelentett egy hirdetést.")
    expect(letter.text).toContain("Valótlan információ: Balatoni Évadnyitó (Sirocco)")
    expect(letter.text).toContain("/admin?terulet=bejelentesek")
    expect(letter.text).toContain("/hirdetes/balatoni-evadnyito-f08f7baf")
    expect(letter.text).toContain("Összesen 3 bejelentés vár elbírálásra.")
    expect(letter.html).toContain("Nincs is ilyen &lt;hajó&gt;.")
    expect(letter.html).not.toContain("<hajó>")
  })

  it("leaves out the empty description", () => {
    const letter = renderReportNotice({ ...notice, details: null, pending: 1 })
    expect(letter.text).not.toContain("Nincs is")
    expect(letter.text).toContain("Az elbírálás az admin oldalon")
  })
})

describe("renderUserReportNotice", () => {
  const userNotice = { reportedName: "Nagy <Béla>", reason: "zaklatas", context: "jelentkezes", details: "Többször felhívott.", reporterName: "Kiss Anna", blocked: true, pending: 2 }

  it("names the reported user, the reason, the place and the block, and links to the review", () => {
    const letter = renderUserReportNotice(userNotice)
    expect(letter.subject).toBe("Új felhasználó-bejelentés: Nagy <Béla>")
    expect(letter.text).toContain("Kiss Anna bejelentett egy felhasználót.")
    expect(letter.text).toContain("Zaklatás vagy sértő viselkedés: Nagy <Béla>")
    expect(letter.text).toContain("Jelentkezésből · Kiss Anna le is tiltotta.")
    expect(letter.text).toContain("/admin?terulet=bejelentesek")
    expect(letter.text).toContain("Összesen 2 felhasználó-bejelentés vár elbírálásra.")
    expect(letter.html).toContain("Nagy &lt;Béla&gt;")
    expect(letter.html).not.toContain("<Béla>")
  })

  it("leaves out the block note when there was none", () => {
    const letter = renderUserReportNotice({ ...userNotice, blocked: false, details: null, pending: 1 })
    expect(letter.text).not.toContain("letiltotta")
    expect(letter.text).not.toContain("felhívott")
  })
})
