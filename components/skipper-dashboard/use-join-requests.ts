"use client"

import { useEffect, useState } from "react"
import { loadJoinRequests, type JoinRequest } from "@/components/skipper-dashboard/join-requests-data"

export function useJoinRequests(ownBoatId: string | null) {
  // A meghívó linkről érkezett kérések. Visszatéréskor is frissülnek: a kapitány közben a levélből vagy a
  // csoportból jöhet át.
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([])
  useEffect(() => {
    if (!ownBoatId) return
    let active = true
    const refresh = () => {
      loadJoinRequests(ownBoatId)
        .then(({ requests }) => {
          if (active) setJoinRequests(requests)
        })
        .catch((error) => console.error("Csatlakozási kérések betöltési hiba:", error))
    }
    refresh()
    window.addEventListener("focus", refresh)
    return () => {
      active = false
      window.removeEventListener("focus", refresh)
    }
  }, [ownBoatId])

  return { joinRequests, setJoinRequests }
}

export type JoinRequestsState = ReturnType<typeof useJoinRequests>
