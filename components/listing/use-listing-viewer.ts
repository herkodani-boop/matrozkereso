"use client"

import { useEffect, useRef, useState } from "react"
import { useAuth } from "@/components/auth-provider"
import { clearPendingApplication, readPendingApplication, sendApplication, withdrawApplication } from "@/components/listing/application"
import type { ListingSummary, PublicListing } from "@/lib/listing-data"
import { ensureProfile } from "@/lib/profile"
import { supabase } from "@/lib/supabase"

// Ki nézi a hirdetést, és mit tehet vele. Az oldal a szerveren mindenkinek ugyanúgy készül el, a saját jelentkezés a
// böngészőben derül ki.

export type ApplicationStatus = "pending" | "accepted" | "rejected"

export type Viewer =
  | { kind: "loading" }
  | { kind: "guest" }
  | { kind: "captain" }
  // Már a hajó csapatának tagja: az eseményre a Csapataim oldalon válaszol.
  | { kind: "member" }
  | { kind: "new" }
  | { kind: "applied"; applicationId: string; status: ApplicationStatus }

type Own = { userId: string; application: { id: string; status: ApplicationStatus } | null; member: boolean; appliedIds: string[] }

const toStatus = (value: unknown): ApplicationStatus => (value === "accepted" || value === "rejected" ? value : "pending")

async function loadOwn(listing: PublicListing, others: ListingSummary[], userId: string): Promise<Own> {
  const [applications, membership] = await Promise.all([
    supabase.from("applications").select("id, ad_id, status").eq("user_id", userId).in("ad_id", [listing.id, ...others.map((other) => other.id)]),
    supabase.from("boat_team_members").select("id").eq("boat_id", listing.boat.id).eq("user_id", userId).eq("status", "active").limit(1),
  ])
  const error = applications.error ?? membership.error
  if (error) throw error
  const own = (applications.data ?? []).find((row) => String(row.ad_id) === listing.id)
  return {
    userId,
    application: own ? { id: String(own.id), status: toStatus(own.status) } : null,
    member: (membership.data ?? []).length > 0,
    appliedIds: (applications.data ?? []).map((row) => String(row.ad_id)),
  }
}

export function useListingViewer(listing: PublicListing, others: ListingSummary[]) {
  const { status: authStatus, user } = useAuth()
  const userId = user?.id ?? null
  const [own, setOwn] = useState<Own | null>(null)
  const [justSent, setJustSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A belépés nélkül megírt jelentkezés: a belépés után magától elmegy.
  const waiting = useRef<{ message: string | null } | null>(null)
  const isCaptain = userId !== null && userId === listing.captainId
  const current = own && own.userId === userId ? own : null

  useEffect(() => {
    if (!user || isCaptain) return
    let active = true

    const run = async () => {
      const loaded = await loadOwn(listing, others, user.id)
      if (!active) return
      const pending = readPendingApplication(user)
      const toSend = waiting.current ?? (pending?.listingId === listing.id ? pending : null)
      waiting.current = null
      if (!toSend) return setOwn(loaded)

      // Amit a regisztrációnál megőriztünk, azzal itt végeztünk, akár elment, akár már nem lehet jelentkezni.
      if (pending?.listingId === listing.id) void clearPendingApplication(listing.id)
      if (loaded.application || loaded.member) return setOwn(loaded)
      if (listing.state !== "open") {
        setOwn(loaded)
        return setError("A jelentkezésed nem ment el, mert közben már nem lehet jelentkezni.")
      }
      setBusy(true)
      try {
        // Az első belépés pillanatában a profil még hiányozhat, anélkül a jelentkezés nem menthető.
        await ensureProfile(user)
        const id = await sendApplication(listing.id, user.id, toSend.message)
        if (!active) return
        setOwn({ ...loaded, application: { id, status: "pending" } })
        setJustSent(true)
      } catch (sendError) {
        if (!active) return
        setOwn(loaded)
        setError(sendError instanceof Error ? sendError.message : "A jelentkezést most nem sikerült elküldeni. Próbáld újra.")
      } finally {
        if (active) setBusy(false)
      }
    }

    run().catch((loadError: unknown) => {
      console.error("A saját jelentkezés betöltési hibája:", loadError)
      // Enélkül is jelentkezhet; ha már jelentkezett, azt a küldéskor az adatbázis jelzi.
      if (active) setOwn({ userId: user.id, application: null, member: false, appliedIds: [] })
    })
    return () => {
      active = false
    }
    // A listing és az others a szerverről jön, oldalon belül nem változik.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isCaptain, listing.id])

  const viewer: Viewer = authStatus === "loading"
    ? { kind: "loading" }
    : !user
      ? { kind: "guest" }
      : isCaptain
        ? { kind: "captain" }
        : !current
          ? { kind: "loading" }
          : current.application
            ? { kind: "applied", applicationId: current.application.id, status: current.application.status }
            : current.member
              ? { kind: "member" }
              : { kind: "new" }

  // Igaz, ha a jelentkezés elment. Belépés nélkül megjegyzi, és a belépés után küldi el.
  async function send(message: string | null): Promise<boolean> {
    setError(null)
    if (!user) {
      waiting.current = { message }
      return false
    }
    setBusy(true)
    try {
      const id = await sendApplication(listing.id, user.id, message)
      setOwn((previous) => ({ userId: user.id, member: previous?.member ?? false, appliedIds: [...(previous?.appliedIds ?? []), listing.id], application: { id, status: "pending" } }))
      setJustSent(true)
      return true
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "A jelentkezést most nem sikerült elküldeni. Próbáld újra.")
      return false
    } finally {
      setBusy(false)
    }
  }

  // Aki a belépést bezárta, annak később ne menjen el magától a jelentkezése.
  async function forgetWaiting() {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) waiting.current = null
  }

  async function withdraw() {
    if (viewer.kind !== "applied") return
    setBusy(true)
    setError(null)
    try {
      await withdrawApplication(viewer.applicationId)
      setOwn((previous) => (previous ? { ...previous, application: null, appliedIds: previous.appliedIds.filter((id) => id !== listing.id) } : previous))
      setJustSent(false)
    } catch (withdrawError) {
      setError(withdrawError instanceof Error ? withdrawError.message : "A jelentkezés visszavonása nem sikerült.")
    } finally {
      setBusy(false)
    }
  }

  return {
    viewer,
    userId,
    busy,
    error,
    justSent,
    // A saját és a már megpályázott hirdetéseket nem ajánljuk.
    others: others.filter((other) => other.captainId !== userId && !current?.appliedIds.includes(other.id)),
    send,
    withdraw,
    forgetWaiting,
  }
}
