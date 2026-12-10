import { describe, expect, it } from "vitest"
import { groupRecipients } from "@/lib/event-message"

const member = (email: string) => ({ email, name: email, isGuest: false })
const guest = (email: string) => ({ email, name: email, isGuest: true })

describe("groupRecipients", () => {
  it("a csapat közös levelet kap, a vendég külön", () => {
    expect(groupRecipients([member("a@x.hu"), guest("v@x.hu"), member("b@x.hu")])).toEqual([
      { to: ["a@x.hu", "b@x.hu"], shared: true },
      { to: ["v@x.hu"], shared: false },
    ])
  })

  it("csupa vendégnél senki nem látja a másik címét", () => {
    expect(groupRecipients([guest("v@x.hu"), guest("w@x.hu")])).toEqual([
      { to: ["v@x.hu"], shared: false },
      { to: ["w@x.hu"], shared: false },
    ])
  })
})
