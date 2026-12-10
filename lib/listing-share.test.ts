import { beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("next/og", () => ({ ImageResponse: class {} }))
vi.mock("sharp", () => ({ default: vi.fn() }))

import { isOwnBoatPhoto } from "./listing-image"
import { shareImagePath } from "./listing-share"
import type { PublicListing } from "./listing-data"

const listing = {
  path: "/hirdetes/balatoni-evadnyito-f08f7baf", title: "Balatoni Évadnyitó", crewNeeded: 2, commitment: "egy-verseny", startDate: "2027-05-08", endDate: null, location: "Balatonfüred",
  boat: { imageUrl: "https://x/hajo.webp", focusX: 50, focusY: 50 }, note: "régi",
} as PublicListing

describe("share image", () => {
  it("gets a new address when something on it changes", () => {
    const path = shareImagePath(listing)
    expect(path).toMatch(/^\/hirdetes\/balatoni-evadnyito-f08f7baf\/kep\?v=[0-9a-f]{10}$/)
    expect(shareImagePath({ ...listing, note: "új" })).toBe(path)
    expect(shareImagePath({ ...listing, crewNeeded: 3 })).not.toBe(path)
    expect(shareImagePath({ ...listing, startDate: "2027-05-09" })).not.toBe(path)
    expect(shareImagePath({ ...listing, boat: { ...listing.boat, focusX: 20 } })).not.toBe(path)
  })
})

describe("isOwnBoatPhoto", () => {
  beforeAll(() => void vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://projekt.supabase.co/"))

  it("lets the server download only from our own boat storage", () => {
    expect(isOwnBoatPhoto("https://projekt.supabase.co/storage/v1/object/public/boats/boats/1-hajo.webp")).toBe(true)
    for (const url of [
      null,
      "/boats/sirocco.png",
      "http://169.254.169.254/latest/meta-data",
      "https://projekt.supabase.co.gonosz.hu/storage/v1/object/public/boats/x",
      "https://projekt.supabase.co/storage/v1/object/public/boats/../../../../../rest/v1/users",
      "https://valaki@gonosz.hu/storage/v1/object/public/boats/x",
    ]) expect(isOwnBoatPhoto(url), String(url)).toBe(false)
  })
})
