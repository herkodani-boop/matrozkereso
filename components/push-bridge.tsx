"use client"

import { Bell, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { nativePlatform } from "@/lib/native-app"
import { forgetPush, listenToPush, pushAvailable, registerPush, type ReceivedPush } from "@/lib/push-client"
import { supabase } from "@/lib/supabase"

// Push-értesítés a telefonos appban (lib/push-client.ts). Böngészőben nem csinál semmit.
// - Belépéskor és induláskor elküldi a telefon azonosítóját, kijelentkezéskor törli.
// - Az értesítésre koppintva a benne lévő oldal nyílik meg.
// - Androidon a nyitott appban a rendszer nem mutatja az értesítést, ezért itt egy sáv jelenik meg felül
//   (iPhone-on a rendszer maga mutatja, mobile/capacitor.config.ts: presentationOptions).
const BANNER_MS = 7000

export function PushBridge() {
  const router = useRouter()
  const [banner, setBanner] = useState<ReceivedPush | null>(null)

  useEffect(() => {
    if (!pushAvailable()) return
    const open = (url: string) => {
      setBanner(null)
      router.push(url)
    }
    const stopListening = listenToPush({
      open,
      received: (push) => {
        if (nativePlatform() === "android") setBanner(push)
      },
    })
    void registerPush()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") void registerPush()
      if (event === "SIGNED_OUT") void forgetPush()
    })
    return () => {
      stopListening()
      subscription.unsubscribe()
    }
  }, [router])

  useEffect(() => {
    if (!banner) return
    const timer = setTimeout(() => setBanner(null), BANNER_MS)
    return () => clearTimeout(timer)
  }, [banner])

  if (!banner) return null
  return (
    <div className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+8px)] z-[100] mx-auto max-w-md" role="status">
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3 shadow-lg">
        <button
          type="button"
          onClick={() => {
            if (banner.url) router.push(banner.url)
            setBanner(null)
          }}
          className="flex min-w-0 flex-1 items-start gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-ink"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
            <Bell className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold leading-snug">{banner.title}</span>
            {banner.body ? <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-muted-foreground">{banner.body}</span> : null}
          </span>
        </button>
        <button type="button" aria-label="Bezárás" onClick={() => setBanner(null)} className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}
