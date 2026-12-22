import type { MutableRefObject } from "react"
import { supabase } from "@/lib/supabase"
import type { ApplicantRecord } from "@/lib/applicants"
import { authorizedFetch } from "@/components/crew/crew-data"
import type { ApplicantStatus, Listing, Setter, DashboardTab } from "@/components/skipper-dashboard/types"
import { experienceLevelLabel } from "@/components/skipper-dashboard/format-utils"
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
  let records: ApplicantRecord[]
  try {
    const response = await authorizedFetch("/api/applications/applicants", { method: "POST", body: JSON.stringify({ listingId: activeListingId }) })
    const result = (await response.json().catch(() => ({}))) as { applicants?: ApplicantRecord[]; error?: string }
    if (!response.ok || !result.applicants) throw new Error(result.error || `Váratlan válasz: ${response.status}`)
    records = result.applicants
  } catch (error) {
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

  const nextStatuses: Record<string, ApplicantStatus> = Object.fromEntries(records.map((record) => [record.id, record.status]))
  const rawApplicants = records.map((record) => ({
    id: record.id,
    userId: record.userId,
    name: record.name ?? "Ismeretlen jelentkező",
    age: record.age ?? undefined,
    phone: record.phone,
    email: record.email,
    avatar: record.avatarUrl ?? "/placeholder.svg",
    level: experienceLevelLabel(record.level),
    contactShared: record.contactShared,
    applicationMessage: record.message,
  }))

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
