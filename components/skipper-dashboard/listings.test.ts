import { describe, expect, it, vi } from "vitest"

vi.mock("@/components/crew/crew-data", () => ({ authorizedFetch: vi.fn() }))

import { applicantsToldText, followEvent, listingWanted, listingWhenAndWhere, toListing, type AdRow } from "./listings"
import type { EventItem } from "./types"

const year = new Date().getFullYear() + 1
const ad: AdRow = {
  id: "h1", event_id: "e1", commitment: "egy-verseny", title: "Balatoni Évadnyitó", location: "Balatonfüred", date_text: `${year}. 05. 08.`, start_date: `${year}-05-08`, end_date: null,
  positions: ["mancsaft", "Foredeck"], crew_needed: 2, experience_level: "kezdo", captain_note: " Szia! ", max_applicants: 25, is_active: true, cancelled_at: null,
}
const event: EventItem = { id: "e1", title: "Balatoni Évadnyitó", date: `${year}. 05. 08.`, location: "Balatonfüred", type: "Verseny", details: "", startDate: `${year}-05-08`, endDate: "", meetingTime: null, oneDay: true, participants: [] }

describe("toListing", () => {
  it("reads the row and says whether it is still open", () => {
    expect(toListing(ad)).toMatchObject({ event: "Balatoni Évadnyitó", roles: ["mancsaft", "fordeck"], level: "kezdo", note: "Szia!", isActive: true, isCancelled: false, isHistorical: false })
    expect(toListing({ ...ad, is_active: false }).isHistorical).toBe(true)
    expect(toListing({ ...ad, start_date: "2020-05-08" }).isHistorical).toBe(true)
  })
})

describe("followEvent", () => {
  const after = { title: "Évadnyitó", location: "Tihany", startDate: `${year}-06-05`, endDate: `${year}-06-06` }

  it("moves the listing of the event, and only that", () => {
    const listings = [toListing(ad), toListing({ ...ad, id: "h2", event_id: "e2" }), toListing({ ...ad, id: "h3", event_id: null })]
    const [own, foreign, unlinked] = followEvent(listings, event, after)
    expect(own).toMatchObject({ event: "Évadnyitó", location: "Tihany", startDate: `${year}-06-05`, endDate: `${year}-06-06`, date: `${year}. 06. 05. – ${year}. 06. 06.` })
    expect(foreign).toBe(listings[1])
    // Ugyanaz a név, nap és helyszín kötés nélkül is az eseményé.
    expect(unlinked).toMatchObject({ eventId: "e1", location: "Tihany" })
  })

  it("closes the listing when the event is deleted", () => {
    expect(followEvent([toListing(ad)], event, null)[0]).toMatchObject({ isActive: false, isCancelled: true, isHistorical: true, eventId: null })
  })
})

describe("listing texts", () => {
  it("says who, when and where in one line each", () => {
    expect(listingWanted(toListing(ad))).toBe("2 fő: segítő legénység, orrban")
    expect(listingWanted(toListing({ ...ad, crew_needed: null, positions: [] }))).toBe("Segítő legénység")
    expect(listingWhenAndWhere(toListing({ ...ad, commitment: "szezon", start_date: `${year}-05-01`, end_date: `${year}-10-31` }))).toBe("Május–október · Balatonfüred")
  })

  it("tells the captain who else gets a letter", () => {
    expect([applicantsToldText(0), applicantsToldText(1), applicantsToldText(3, true)]).toEqual(["", "A jelentkeződnek írunk róla.", "A 3 jelentkeződnek is írunk róla."])
  })
})
