"use client"

import { useEffect, useRef, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import type {
  ApplicantStatus,
  Listing,
  UserProfile,
  Boat,
  EventItem,
  TeamMember,
  DashboardTab,
} from "@/components/skipper-dashboard/types"
import { loadBoatEvents } from "@/components/skipper-dashboard/event-data"
import { loadTeamMembers } from "@/components/skipper-dashboard/team-data"
import { loadListings, loadApplicants } from "@/components/skipper-dashboard/listing-data"

// A kapitányi felület adatai és a betöltésük: profil, hajó (csapat, hirdetések, események), jelentkezők.
export function useDashboardData(user: ReturnType<typeof useAuth>["user"]) {
  const [activeDashboardTab, setActiveDashboardTab] = useState<DashboardTab>("events")
  const [listings, setListings] = useState<Listing[]>([])
  const [selectedId, setSelectedId] = useState<string>("")
  const [pendingCountsMap, setPendingCountsMap] = useState<Record<string, number>>({})
  const [loadingListings, setLoadingListings] = useState(false)
  const [listingsLoadError, setListingsLoadError] = useState<string | null>(null)
  const [pendingCountsError, setPendingCountsError] = useState<string | null>(null)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [formerMembers, setFormerMembers] = useState<TeamMember[]>([])
  const [teamLoading, setTeamLoading] = useState(false)
  const [teamError, setTeamError] = useState<string | null>(null)
  const [teamLoadError, setTeamLoadError] = useState<string | null>(null)
  const [events, setEvents] = useState<EventItem[]>([])
  const [eventsLoadError, setEventsLoadError] = useState<string | null>(null)
  const [showPastEvents, setShowPastEvents] = useState(false)
  const [pastEventsTotal, setPastEventsTotal] = useState(0)
  const [pastEventsFetched, setPastEventsFetched] = useState(0)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [boat, setBoat] = useState<Boat | null>(null)
  const [hasBoat, setHasBoat] = useState(false)
  const [boatLoading, setBoatLoading] = useState(true)
  const [boatLoadError, setBoatLoadError] = useState<string | null>(null)
  const [applicantsLoading, setApplicantsLoading] = useState(false)
  const [applicantsLoadError, setApplicantsLoadError] = useState<string | null>(null)
  const [statuses, setStatuses] = useState<Record<string, ApplicantStatus>>({})
  const [listingsRefreshKey, setListingsRefreshKey] = useState(0)
  const initialTabResolvedRef = useRef(false)
  const userId = user?.id ?? null

  // A bejelentkezés hiányát a RequireAuth kezeli (átirányít).
  useEffect(() => {
    if (!userId) return

    let active = true

    const fetchProfile = async () => {
      const { data: profileData, error: profileError } = await supabase
        .from("users")
        .select("full_name, role, avatar_url")
        .eq("id", userId)
        .maybeSingle()
      if (!active) return

      if (profileError) {
        console.error("Profil lekérdezési hiba:", profileError)
        setProfile(null)
        return
      }

      if (!profileData) {
        // A felhasználó sorainak létrehozása még zajlik.
        return
      }

      setProfile(profileData)
    }

    void fetchProfile()

    return () => {
      active = false
    }
  }, [userId])

  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- kijelentkezéskor a hajó adatai törlődnek
      setBoat(null)
      setHasBoat(false)
      setTeamMembers([])
      return
    }

    const fetchBoat = async () => {
      setBoatLoading(true)
      setBoatLoadError(null)

      try {
        const { data: boatData, error } = await supabase
          .from("boats")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle()

        if (error) {
          throw error
        }

        if (boatData) {
          setBoat(boatData)
          setHasBoat(true)
          await loadTeamMembers(boatData.id, {
            setTeamLoading,
            setTeamError,
            setTeamLoadError,
            setTeamMembers,
            setFormerMembers,
          })
          await loadListings(boatData.id, {
            setLoadingListings,
            setListingsLoadError,
            setPendingCountsError,
            setListings,
            setSelectedId,
            setPendingCountsMap,
            setActiveDashboardTab,
            initialTabResolvedRef,
          })
          await loadBoatEvents(boatData.id, user.id, {
            setEventsLoadError,
            setShowPastEvents,
            setPastEventsFetched,
            setEvents,
            setPastEventsTotal,
          })
        } else {
          setBoat(null)
          setHasBoat(false)
          setTeamMembers([])
          setFormerMembers([])
          setListings([])
          setSelectedId("")
          setEvents([])
          setPastEventsTotal(0)
          setPastEventsFetched(0)
        }
      } catch (error) {
        console.error("Hajó lekérdezési hiba:", error)
        setBoat(null)
        setHasBoat(false)
        setBoatLoadError("A hajó adatait nem sikerült betölteni. Ellenőrizd a kapcsolatot, majd próbáld újra.")
      } finally {
        setBoatLoading(false)
      }
    }

    void fetchBoat()
  }, [user, listingsRefreshKey])

  const activeListingId = selectedId
  const activeCrewCount = teamMembers.filter((member) => member.status === "active").length

  useEffect(() => {
    if (!activeListingId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- kiválasztott hirdetés nélkül nincs folyamatban betöltés
      setApplicantsLoading(false)
      setApplicantsLoadError(null)
      return
    }

    let cancelled = false

    void loadApplicants(activeListingId, () => cancelled, {
      setApplicantsLoading,
      setApplicantsLoadError,
      setListings,
      setStatuses,
    })

    return () => {
      cancelled = true
    }
  }, [activeListingId, listingsRefreshKey])

  return {
    activeDashboardTab,
    setActiveDashboardTab,
    listings,
    setListings,
    selectedId,
    setSelectedId,
    pendingCountsMap,
    setPendingCountsMap,
    loadingListings,
    setLoadingListings,
    listingsLoadError,
    setListingsLoadError,
    pendingCountsError,
    setPendingCountsError,
    teamMembers,
    setTeamMembers,
    formerMembers,
    setFormerMembers,
    teamLoading,
    setTeamLoading,
    teamError,
    setTeamError,
    teamLoadError,
    setTeamLoadError,
    events,
    setEvents,
    eventsLoadError,
    setEventsLoadError,
    showPastEvents,
    setShowPastEvents,
    pastEventsTotal,
    setPastEventsTotal,
    pastEventsFetched,
    setPastEventsFetched,
    profile,
    setProfile,
    boat,
    setBoat,
    hasBoat,
    setHasBoat,
    boatLoading,
    setBoatLoading,
    boatLoadError,
    setBoatLoadError,
    applicantsLoading,
    setApplicantsLoading,
    applicantsLoadError,
    setApplicantsLoadError,
    statuses,
    setStatuses,
    listingsRefreshKey,
    setListingsRefreshKey,
    initialTabResolvedRef,
    userId,
    activeListingId,
    activeCrewCount,
  }
}

export type DashboardData = ReturnType<typeof useDashboardData>
