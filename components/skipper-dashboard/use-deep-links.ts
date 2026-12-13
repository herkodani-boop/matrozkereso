"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { useModals } from "@/components/skipper-dashboard/use-modals"
import { useEventActions } from "@/components/skipper-dashboard/use-event-actions"
import { useTeamActions } from "@/components/skipper-dashboard/use-team-actions"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { ListingView } from "@/components/skipper-dashboard/use-listing-view"

export function useDeepLinks({
  setActiveDashboardTab,
  listings,
  setSelectedId,
  setTeamError,
  events,
  hasBoat,
  boatLoading,
  initialTabResolvedRef,
  openModal,
  openListingModalFromEvent,
  setExpandedEventId,
  setIsNewEventModalOpen,
  resetNewEventForm,
  setIsInviteModalOpen,
  setApplicantFilter,
  openCrewBoatForm,
}: {
  setActiveDashboardTab: DashboardData["setActiveDashboardTab"]
  listings: DashboardData["listings"]
  setSelectedId: DashboardData["setSelectedId"]
  setTeamError: DashboardData["setTeamError"]
  events: DashboardData["events"]
  hasBoat: DashboardData["hasBoat"]
  boatLoading: DashboardData["boatLoading"]
  initialTabResolvedRef: DashboardData["initialTabResolvedRef"]
  openModal: ReturnType<typeof useModals>["openModal"]
  openListingModalFromEvent: ReturnType<typeof useModals>["openListingModalFromEvent"]
  setExpandedEventId: ReturnType<typeof useEventActions>["setExpandedEventId"]
  setIsNewEventModalOpen: ReturnType<typeof useEventActions>["setIsNewEventModalOpen"]
  resetNewEventForm: ReturnType<typeof useEventActions>["resetNewEventForm"]
  setIsInviteModalOpen: ReturnType<typeof useTeamActions>["setIsInviteModalOpen"]
  setApplicantFilter: ListingView["setApplicantFilter"]
  // ?hajo=uj: a hajó nélküli fiók (matróz) hajófelvétele, a Profilomból és a kezdőlapról.
  openCrewBoatForm: () => void
}) {
  // A kezdőlap mélylinkjei, a betöltés végén egyszer feldolgozva:
  // ?hirdetes=uj, ?esemeny=uj, ?esemeny=<id>, ?jelentkezok=<hirdetés id>,
  // ?hirdetes-esemenyre=<esemény id>, ?meghivas=uj, ?ful=esemenyek|hirdetesek|csapat, ?hajo=uj (csak hajó nélkül)
  // Feldolgozás után kivesszük őket a címből, így egy értesítés linkje a már nyitott oldalon is működik.
  const searchParams = useSearchParams()
  useEffect(() => {
    if (boatLoading) return
    const params = new URLSearchParams(searchParams)
    const keys = ["hirdetes", "esemeny", "jelentkezok", "hirdetes-esemenyre", "meghivas", "ful", "hajo"]
    if (!keys.some((key) => params.has(key))) return
    const listingAction = params.get("hirdetes")
    const eventParam = params.get("esemeny")
    const applicantsListingId = params.get("jelentkezok")
    const listingForEventId = params.get("hirdetes-esemenyre")
    const inviteAction = params.get("meghivas")
    const tab = params.get("ful")
    const boatAction = params.get("hajo")
    keys.forEach((key) => params.delete(key))
    const query = params.toString()
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`)
    if (!hasBoat) {
      if (boatAction === "uj") openCrewBoatForm()
      return
    }

    if (listingAction === "uj") {
      openModal("listing")
    } else if (eventParam === "uj") {
      setActiveDashboardTab("events")
      resetNewEventForm()
      setIsNewEventModalOpen(true)
    } else if (eventParam) {
      setActiveDashboardTab("events")
      setExpandedEventId(eventParam)
    } else if (applicantsListingId && listings.some((listing) => listing.id === applicantsListingId)) {
      initialTabResolvedRef.current = true
      setActiveDashboardTab("listings")
      setApplicantFilter(null)
      setSelectedId(applicantsListingId)
    } else if (listingForEventId) {
      const event = events.find((item) => item.id === listingForEventId)
      if (event) openListingModalFromEvent(event)
    } else if (inviteAction === "uj") {
      setActiveDashboardTab("team")
      setTeamError(null)
      setIsInviteModalOpen(true)
    } else if (tab === "esemenyek" || tab === "hirdetesek" || tab === "csapat") {
      setActiveDashboardTab(tab === "esemenyek" ? "events" : tab === "hirdetesek" ? "listings" : "team")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boatLoading, hasBoat, searchParams])
}
