import { describe, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"
import { androidAssetLinks, APP_LINK_PATHS, appleAppSiteAssociation } from "@/lib/app-links"
import { createNonce } from "@/lib/native-auth"

vi.mock("@/lib/supabase", () => ({ supabase: {} }))

describe("az app linkjei", () => {
  it("az iPhone-os fájl mindkét appot és minden útvonalat felsorol", () => {
    const aasa = appleAppSiteAssociation()
    expect(aasa.applinks.details[0].appIDs).toEqual(["M2R23KAMZ2.com.matrozkereso.app", "M2R23KAMZ2.com.matrozkereso.app.teszt"])
    expect(aasa.applinks.details[0].components).toHaveLength(APP_LINK_PATHS.length)
    expect(aasa.applinks.details[0].components).toContainEqual({ "/": "/hirdetes/*" })
  })

  it("az androidos fájlban mindkét csomag ujjlenyomattal szerepel", () => {
    const links = androidAssetLinks()
    expect(links.map((link) => link.target.package_name)).toEqual(["com.matrozkereso.app", "com.matrozkereso.app.teszt"])
    for (const link of links) expect(link.target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
  })

  it("az AndroidManifest ugyanazokat az útvonalakat kezeli", () => {
    const manifest = readFileSync("mobile/android/app/src/main/AndroidManifest.xml", "utf8")
    const inManifest = [...manifest.matchAll(/android:(path|pathPrefix)="([^"]+)"/g)].map(([, kind, path]) => (kind === "pathPrefix" ? `${path}*` : path))
    expect(inManifest.sort()).toEqual([...APP_LINK_PATHS].sort())
  })
})

describe("createNonce", () => {
  it("a kivonat a nyers érték SHA-256-ja, hexában", async () => {
    const { raw, hashed } = await createNonce()
    expect(raw).toMatch(/^[0-9a-f]{64}$/)
    const expected = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw))).toString("hex")
    expect(hashed).toBe(expected)
  })
})
