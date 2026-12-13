"use client"

import { useMemo, useState } from "react"
import type { ApplicantStatus, Listing } from "@/components/skipper-dashboard/types"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"

export const APPLICANT_PAGE_SIZE = 15

export function useListingView(data: DashboardData) {
  const { listings, selectedId, setSelectedId, pendingCountsMap, statuses } = data

  const [showPreviousListings, setShowPreviousListings] = useState(false)
  const [applicantFilter, setApplicantFilter] = useState<ApplicantStatus | null>(null)
  const [applicantLimit, setApplicantLimit] = useState(APPLICANT_PAGE_SIZE)
  const [applicantSearch, setApplicantSearch] = useState("")
  const [pinnedApplicantIds, setPinnedApplicantIds] = useState<string[]>([])

  const selectListingForApplicants = (listingId: string) => {
    setApplicantFilter(null)
    setApplicantLimit(APPLICANT_PAGE_SIZE)
    setApplicantSearch("")
    setPinnedApplicantIds([])
    setSelectedId(listingId)
  }

  const toggleListing = (listingId: string) => {
    setApplicantFilter(null)
    setApplicantLimit(APPLICANT_PAGE_SIZE)
    setApplicantSearch("")
    setPinnedApplicantIds([])
    setSelectedId((previous) => (previous === listingId ? "" : listingId))
  }

  const selected = useMemo(
    () =>
      listings.find((l) => l.id === selectedId) ??
      ({ id: "", eventId: null, commitment: "egy-verseny", event: "Válassz hirdetést", location: "", date: "", startDate: null, endDate: null, roles: [], crewNeeded: null, level: "halado", note: "", maxApplicants: null, isActive: true, isCancelled: false, isHistorical: false, applicants: [] } satisfies Listing as Listing),
    [listings, selectedId],
  )
  const applicantCounts = { pending: 0, accepted: 0, rejected: 0 }
  for (const item of selected.applicants) {
    applicantCounts[statuses[item.id] ?? "pending"] += 1
  }
  const activeApplicantFilter: ApplicantStatus =
    applicantFilter ??
    (applicantCounts.pending > 0
      ? "pending"
      : applicantCounts.accepted > 0
        ? "accepted"
        : applicantCounts.rejected > 0
          ? "rejected"
          : "pending")
  const normalizedApplicantSearch = applicantSearch.trim().toLowerCase()
  const filteredApplicants = selected.applicants.filter(
    (item) =>
      ((statuses[item.id] ?? "pending") === activeApplicantFilter || pinnedApplicantIds.includes(item.id)) &&
      (!normalizedApplicantSearch || item.name.toLowerCase().includes(normalizedApplicantSearch)),
  )
  const visibleApplicants = filteredApplicants.slice(0, applicantLimit)
  const previousListingsCount = listings.filter((listing) => listing.isHistorical).length
  const displayedListings = showPreviousListings
    ? listings
    : listings.filter((listing) => !listing.isHistorical)

  function pendingCount(listing: Listing) {
    return listing.applicants.filter((a) => (statuses[a.id] ?? "pending") === "pending").length
  }

  // Betöltött jelentkezőknél a helyi döntéseket is figyelembe vesszük, egyébként a betöltéskori szám érvényes.
  function livePendingCount(listing: Listing) {
    return listing.applicants.length > 0 ? pendingCount(listing) : (pendingCountsMap[listing.id] ?? 0)
  }

  const totalPendingCount = listings
    .filter((listing) => !listing.isHistorical)
    .reduce((sum, listing) => sum + livePendingCount(listing), 0)

  return {
    showPreviousListings,
    setShowPreviousListings,
    applicantFilter,
    setApplicantFilter,
    applicantLimit,
    setApplicantLimit,
    applicantSearch,
    setApplicantSearch,
    pinnedApplicantIds,
    setPinnedApplicantIds,
    selectListingForApplicants,
    toggleListing,
    selected,
    applicantCounts,
    activeApplicantFilter,
    normalizedApplicantSearch,
    filteredApplicants,
    visibleApplicants,
    previousListingsCount,
    displayedListings,
    pendingCount,
    livePendingCount,
    totalPendingCount,
  }
}

export type ListingView = ReturnType<typeof useListingView>
