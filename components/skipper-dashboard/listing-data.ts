import type { MutableRefObject } from "react"
import { supabase } from "@/lib/supabase"
import type { ApplicantStatus, Listing, UserRow, Setter, DashboardTab } from "@/components/skipper-dashboard/types"
import { calculateAge, experienceLevelLabel, resolveAvatarUrl } from "@/components/skipper-dashboard/format-utils"
import { toListing } from "@/components/skipper-dashboard/listings"

export async function loadListings(
  boatId: string,
  {
    setLoadingListings,
    setListingsLoadError,
    setPendingCountsError,
    setListings,
    setSelectedId,
    setPendingCountsMap,
    setActiveDashboardTab,
    initialTabResolvedRef,
  }: {
    setLoadingListings: Setter<boolean>
    setListingsLoadError: Setter<string | null>
    setPendingCountsError: Setter<string | null>
    setListings: Setter<Listing[]>
    setSelectedId: Setter<string>
    setPendingCountsMap: Setter<Record<string, number>>
    setActiveDashboardTab: Setter<DashboardTab>
    initialTabResolvedRef: MutableRefObject<boolean>
  },
) {
  setLoadingListings(true)
  setListingsLoadError(null)
  setPendingCountsError(null)
  // Először próbáljunk egy egyszerűbb lekérdezést
  const { data: adsData, error: adsError } = await supabase
    .from("ads")
    .select("*")
    .eq("boat_id", boatId)
    .order("created_at", { ascending: false })

  if (adsError) {
    console.error("Hirdetések lekérdezési hiba:", adsError)
    console.error("Error details:", {
      message: adsError?.message,
      code: adsError?.code,
      details: adsError?.details,
      hint: adsError?.hint,
    })
    setListings([])
    setSelectedId("")
    setListingsLoadError("A hirdetéseket nem sikerült betölteni. Ellenőrizd a kapcsolatot, majd próbáld újra.")
    setLoadingListings(false)
    return
  }

  // A törölt hirdetés a dashboardról is eltűnik; a lezárt a korábbiak között marad.
  const allAds = (adsData ?? []).filter((ad) => ad.is_deleted !== true)

  if (allAds.length > 0) {
    const mapped: Listing[] = allAds.map((ad) => toListing(ad))

    mapped.sort((a, b) => Number(a.isHistorical) - Number(b.isHistorical))

    setListings((prev) => {
      const previousById = new Map(prev.map((listing) => [listing.id, listing]))
      return mapped.map((listing) => ({
        ...listing,
        applicants: previousById.get(listing.id)?.applicants ?? [],
      }))
    })

    setSelectedId((prev) => (prev && mapped.some((listing) => listing.id === prev) ? prev : ""))

    // Pending számok lekérése az összes hirdetéshez
    const adIds = allAds.map((ad) => ad.id)
    const { data: pendingApps, error: pendingAppsError } = await supabase
      .from("applications")
      .select("ad_id")
      .in("ad_id", adIds)
      .eq("status", "pending")

    if (pendingAppsError) {
      console.error("Függő jelentkezések számolási hiba:", pendingAppsError)
      setPendingCountsMap({})
      setPendingCountsError("A függő jelentkezések száma nem tölthető be.")
    } else {
    const countsMap: Record<string, number> = {}
    pendingApps?.forEach((app: { ad_id: string }) => {
      countsMap[app.ad_id] = (countsMap[app.ad_id] ?? 0) + 1
    })
    setPendingCountsMap(countsMap)

    // Első betöltéskor, ha döntésre váró jelentkező van, oda visszük a kapitányt.
    if (!initialTabResolvedRef.current) {
      initialTabResolvedRef.current = true
      const busiestListing = mapped
        .filter((listing) => !listing.isHistorical && (countsMap[listing.id] ?? 0) > 0)
        .sort((first, second) => (countsMap[second.id] ?? 0) - (countsMap[first.id] ?? 0))[0]
      if (busiestListing) {
        setActiveDashboardTab("listings")
        setSelectedId((prev) => prev || busiestListing.id)
      }
    }
    }
  } else {
    setListings([])
    setSelectedId("")
    setPendingCountsMap({})
    setPendingCountsError(null)
  }
  setLoadingListings(false)
}

export async function loadApplicants(
  activeListingId: string,
  isCancelled: () => boolean,
  {
    setApplicantsLoading,
    setApplicantsLoadError,
    setListings,
    setStatuses,
  }: {
    setApplicantsLoading: Setter<boolean>
    setApplicantsLoadError: Setter<string | null>
    setListings: Setter<Listing[]>
    setStatuses: Setter<Record<string, ApplicantStatus>>
  },
) {
  setApplicantsLoading(true)
  setApplicantsLoadError(null)
  const { data, error } = await supabase
    .from("applications")
    .select("id, user_id, status, message, captain_contact_shared_at")
    .eq("ad_id", activeListingId)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Jelentkezők lekérdezési hiba:", error)
    if (!isCancelled()) {
      setApplicantsLoadError("A jelentkezőket nem sikerült betölteni. Ellenőrizd a kapcsolatot, majd próbáld újra.")
      setApplicantsLoading(false)
    }
    return
  }

  if (isCancelled()) {
    return
  }

  const applications = (data ?? []) as Array<{
    id: string
    user_id: string
    status?: ApplicantStatus
    message?: string | null
    captain_contact_shared_at?: string | null
  }>
  const userIds = Array.from(new Set(applications.map((application) => application.user_id).filter(Boolean)))

  const profilesByUserId = new Map<string, UserRow>()

  if (userIds.length > 0) {
    const { data: usersById, error: usersByIdError } = await supabase
      .from("users")
      .select("*")
      .in("id", userIds)

    if (usersByIdError) {
      console.error("Felhasználók lekérdezési hiba:", usersByIdError)
    } else {
      ;(usersById ?? []).forEach((userRow: UserRow) => {
        if (userRow?.id) {
          profilesByUserId.set(userRow.id, userRow)
        }
      })
    }
  }

  const nextStatuses: Record<string, ApplicantStatus> = {}
  const rawApplicants = applications.map((application) => {
    const userData = profilesByUserId.get(application.user_id)
    const status: ApplicantStatus =
      application.status === "accepted" || application.status === "rejected" ? application.status : "pending"
    nextStatuses[String(application.id)] = status

    const birthdateValue =
      userData?.birthdate ??
      userData?.birth_date ??
      userData?.date_of_birth

    return {
      id: String(application.id),
      userId: String(application.user_id),
      name: userData?.full_name ?? "Ismeretlen jelentkező",
      age: birthdateValue ? calculateAge(String(birthdateValue)) : undefined,
      phone: userData?.phone ?? "Nincs megadva",
      email: userData?.email ?? "Nincs megadva",
      avatar: resolveAvatarUrl(userData),
        level: experienceLevelLabel(userData?.level),
      contactShared: Boolean(application.captain_contact_shared_at),
      applicationMessage:
        typeof application.message === "string" && application.message.trim().length > 0
          ? application.message.trim()
          : null,
    }
  })

  setListings((prev) =>
    prev.map((listing) => {
      if (listing.id !== activeListingId) {
        return listing
      }

      return {
        ...listing,
        applicants: rawApplicants.map((applicant) => ({
          ...applicant,
        })),
      }
    }),
  )

  setStatuses((prev) => ({ ...prev, ...nextStatuses }))
  setApplicantsLoading(false)
}
