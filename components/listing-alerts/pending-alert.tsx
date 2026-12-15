"use client"

import { useEffect, useRef } from "react"
import type { User } from "@supabase/supabase-js"
import { useAuth } from "@/components/auth-provider"
import { supabase } from "@/lib/supabase"
import { normalizeAlertCondition, type AlertCondition } from "@/lib/listing-alert-condition"
import { alertsRequest, announceAlertsChanged } from "./alerts-api"

// A vendégként kért „Szólj, ha lesz ilyen hely” a belépés után magától bekapcsol. Két helyről jöhet: a böngésző
// őrzi (belépés az ablakban, Google- vagy Facebook-belépés), és regisztrációnál a fiók is, mert a megerősítő levelet
// sokan másik böngészőben vagy eszközön nyitják meg.

const INTENT_KEY = "matrozkereso:szabad-hely-ertesites"
const KEEP_MS = 7 * 86_400_000
const LOCAL_MS = 60 * 60_000

export function rememberAlertIntent(condition: AlertCondition) {
  try {
    window.localStorage.setItem(INTENT_KEY, JSON.stringify({ ...condition, at: Date.now() }))
  } catch {
    // Privát ablakban nem tárolható; regisztrációnál a fiók így is megőrzi.
  }
}

function takeLocalIntent(): AlertCondition | null {
  try {
    const raw = window.localStorage.getItem(INTENT_KEY)
    window.localStorage.removeItem(INTENT_KEY)
    const saved = raw ? (JSON.parse(raw) as Record<string, unknown>) : null
    return saved && Date.now() - Number(saved.at) < LOCAL_MS ? normalizeAlertCondition(saved) : null
  } catch {
    return null
  }
}

function accountIntent(user: Pick<User, "user_metadata">): AlertCondition | null {
  const saved = user.user_metadata?.pending_listing_alert as Record<string, unknown> | null | undefined
  return saved && Date.now() - Number(saved.at) < KEEP_MS ? normalizeAlertCondition(saved) : null
}

// A fejlécben él, így bármelyik oldalra érkezik is vissza a belépés után.
export function PendingListingAlert() {
  const { user } = useAuth()
  const handled = useRef<string | null>(null)

  useEffect(() => {
    if (!user || handled.current === user.id) return
    handled.current = user.id
    const fromAccount = accountIntent(user)
    const fromBrowser = takeLocalIntent()
    const intents = [fromAccount, fromBrowser].filter((intent): intent is AlertCondition => intent !== null)
    if (intents.length === 0 && !user.user_metadata?.pending_listing_alert) return

    void (async () => {
      for (const intent of intents) {
        await alertsRequest({ action: "create", ...intent }).catch((error: unknown) => console.error("A kért szabad hely értesítés nem jött létre:", error))
      }
      if (user.user_metadata?.pending_listing_alert) {
        const { error } = await supabase.auth.updateUser({ data: { pending_listing_alert: null } })
        if (error) console.error("A megőrzött értesítéskérés törlési hibája:", error)
      }
      if (intents.length > 0) announceAlertsChanged()
    })()
  }, [user])

  return null
}
