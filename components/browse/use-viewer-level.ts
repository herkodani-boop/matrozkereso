"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { listingLevelsFor } from "@/lib/open-listings"
import { LEVELS, type Level } from "@/lib/profile-completion"

// A Szabad helyek szint szerinti sorrendje: a belépett matróz profiljában megadott szint, és hogy kapitány-e (van-e
// hajója, mint a kezdőlapon). fit: a szintjéhez illő hirdetésszintek (lib/open-listings listingLevelsFor); null, ha nincs
// szint szerinti sorrend: vendég, kapitány, profi, vagy nincs megadva a szint.
export type ViewerLevel = { ready: boolean; level: Level | null; fit: Level[] | null }

const NONE: ViewerLevel = { ready: true, level: null, fit: null }

// A lap memóriájában: egy hirdetésről visszalépve rögtön tudjuk, így a megjegyzett találatok kulcsa is egyezik.
let cache: { userId: string; value: ViewerLevel } | null = null

export function forgetViewerLevel() {
  cache = null
}

async function loadViewerLevel(userId: string): Promise<ViewerLevel> {
  const [profile, boats] = await Promise.all([
    supabase.from("users").select("level").eq("id", userId).maybeSingle(),
    supabase.from("boats").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ])
  if (profile.error) console.error("A Szabad helyek nem kapta meg a profil szintjét:", profile.error)
  if (boats.error) console.error("A Szabad helyek nem tudta, kapitány-e a látogató:", boats.error)
  const captain = (boats.count ?? 0) > 0
  const raw = profile.data?.level
  const level = (LEVELS as readonly unknown[]).includes(raw) ? (raw as Level) : null
  if (captain || !level) return NONE
  return { ready: true, level, fit: listingLevelsFor(level) }
}

export function useViewerLevel(userId: string | null): ViewerLevel {
  const cached = userId && cache?.userId === userId ? cache.value : null
  const [state, setState] = useState<{ userId: string; value: ViewerLevel } | null>(cached && userId ? { userId, value: cached } : null)

  useEffect(() => {
    if (!userId || (state?.userId === userId && state.value.ready)) return
    let active = true
    const done = (value: ViewerLevel) => {
      cache = { userId, value }
      if (active) setState({ userId, value })
    }
    // Ha nem sikerül, szint szerinti sorrend nélkül, ahogy eddig.
    loadViewerLevel(userId)
      .then(done)
      .catch((error: unknown) => {
        console.error("A Szabad helyek szint szerinti sorrendje nem töltődött be:", error)
        done(NONE)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  if (!userId) return NONE
  if (state?.userId === userId) return state.value
  return { ready: false, level: null, fit: null }
}
