"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { needsProfileCompletion } from "@/lib/social-login"

// Ezek a kiegészítés előtt is megnyílnak: maga a kiegészítő oldal, a jogi szövegek, a Súgó és a belépés lépései.
const OPEN_PATHS = /^\/(profil-kiegeszitese|aszf|adatkezelesi-tajekoztato|sugo|auth)(\/|$)/

// Aki Google- vagy Facebook-fiókkal regisztrált, de még nem adta meg a telefonszámát, a születési dátumát és
// nem fogadta el az ÁSZF-et, azt bármelyik oldalról a kiegészítéshez visszük, majd onnan vissza.
export function ProfileCompletionGate() {
  const { session } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const user = session?.user ?? null

  useEffect(() => {
    if (!user || !needsProfileCompletion(user) || OPEN_PATHS.test(pathname)) return
    const next = `${pathname}${window.location.search}`
    router.replace(`/profil-kiegeszitese?${new URLSearchParams({ next })}`)
  }, [user, pathname, router])

  return null
}
