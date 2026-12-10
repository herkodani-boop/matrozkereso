"use client"

import { useState } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { formatRelativeTime } from "@/lib/notifications"
import { experienceLevelLabel } from "./format-utils"
import { decideJoinRequests, type ApprovedMember, type JoinRequest } from "./join-requests-data"

// A meghívó linkről érkezettek a csapatlista tetején. Felvétel után rögtön a csapattagok közé kerülnek.
export function JoinRequests({
  boatId,
  requests,
  onDecided,
}: {
  boatId: string
  requests: JoinRequest[]
  onDecided: (decidedIds: string[], members: ApprovedMember[]) => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (requests.length === 0) return null

  async function decide(key: string, ids: string[], decision: "approve" | "reject") {
    if (busy) return
    setBusy(key)
    setError(null)
    try {
      const { decidedIds, members, failed } = await decideJoinRequests(boatId, ids, decision)
      if (failed > 0) setError(`${failed} felvétel nem sikerült. Próbáld újra.`)
      // Akiről közben máshol döntöttél, az is lekerül a listáról.
      onDecided(failed > 0 ? decidedIds : ids, members)
    } catch (decideError) {
      console.error("Csatlakozási kérés döntési hiba:", decideError)
      setError(decideError instanceof Error ? decideError.message : "A döntést nem sikerült elmenteni. Próbáld újra.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="bg-brand-orange/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-orange/25 px-5 py-2.5">
        <h3 className="text-[15px] font-semibold text-attention-ink">Jóváhagyásra vár · {requests.length}</h3>
        {requests.length > 1 ? (
          <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void decide("all", requests.map((request) => request.id), "approve")} className="h-11 bg-card font-semibold text-brand-ink">
            {busy === "all" ? "Felvétel..." : "Mindenkit felveszek"}
          </Button>
        ) : null}
      </div>
      {error ? <p role="alert" className="border-b border-brand-orange/25 px-5 py-2.5 text-sm text-destructive">{error}</p> : null}
      <ul>
        {requests.map((request) => (
          <li key={request.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-brand-orange/25 px-5 py-3">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-brand-orange/30 bg-card text-sm font-semibold text-attention-ink" aria-hidden="true">
              {request.avatarUrl ? <Image src={request.avatarUrl} alt="" fill sizes="44px" className="object-cover" /> : request.name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("")}
            </span>
            <div className="min-w-0 flex-[999_1_220px]">
              <p className="text-base font-semibold">{request.name}</p>
              <p className="text-sm text-foreground/75">
                {["A meghívó linkről", formatRelativeTime(request.createdAt), request.level ? experienceLevelLabel(request.level) : null, request.formerMember ? "korábbi tag" : null].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <Button type="button" disabled={busy !== null} onClick={() => void decide(request.id, [request.id], "approve")} aria-label={`Felveszem: ${request.name}`} className="h-11 bg-brand! px-4 font-semibold text-white! hover:bg-brand/90!">
                {busy === request.id ? "Mentés..." : "Felveszem"}
              </Button>
              <Button type="button" variant="ghost" disabled={busy !== null} onClick={() => void decide(request.id, [request.id], "reject")} aria-label={`Elutasítom: ${request.name}`} className="h-11 px-3 font-semibold text-foreground/75">
                Elutasítom
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
