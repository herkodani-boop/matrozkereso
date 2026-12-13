"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import type { ApplicantStatus, UserRow } from "@/components/skipper-dashboard/types"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"

export function useProfileDialog(listings: DashboardData["listings"]) {
  const [photoPreview, setPhotoPreview] = useState<{ src: string; name: string } | null>(null)
  const [profileTarget, setProfileTarget] = useState<{ userId: string; name: string; avatar: string } | null>(null)
  const [profileDetails, setProfileDetails] = useState<{
    loading: boolean
    row: UserRow | null
    applicationId: string | null
    applicationStatus: ApplicantStatus | null
  }>({ loading: false, row: null, applicationId: null, applicationStatus: null })

  useEffect(() => {
    if (!profileTarget) return
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect -- másik profil választásakor azonnal a betöltés látszik
    setProfileDetails({ loading: true, row: null, applicationId: null, applicationStatus: null })

    const loadProfile = async () => {
      const listingIds = listings.map((listing) => listing.id)
      const [userResult, applicationResult] = await Promise.all([
        supabase.from("users").select("*").eq("id", profileTarget.userId).maybeSingle(),
        listingIds.length > 0
          ? supabase.from("applications").select("id, status").eq("user_id", profileTarget.userId).in("ad_id", listingIds)
          : Promise.resolve({ data: [] as Array<{ id: string; status?: string }>, error: null }),
      ])
      if (cancelled) return
      if (userResult.error) console.error("Felhasználói profil lekérdezési hiba:", userResult.error)
      const applications = (applicationResult.data ?? []) as Array<{ id: string; status?: string }>
      const accepted = applications.find((application) => application.status === "accepted")
      const chosen = accepted ?? applications[0] ?? null
      setProfileDetails({
        loading: false,
        row: (userResult.data as UserRow | null) ?? null,
        applicationId: accepted ? String(accepted.id) : null,
        applicationStatus: chosen
          ? chosen.status === "accepted" || chosen.status === "rejected" ? chosen.status : "pending"
          : null,
      })
    }

    void loadProfile()
    return () => {
      cancelled = true
    }
  }, [profileTarget, listings])

  return { photoPreview, setPhotoPreview, profileTarget, setProfileTarget, profileDetails, setProfileDetails }
}

export type ProfileDialogState = ReturnType<typeof useProfileDialog>
