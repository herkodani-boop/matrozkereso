"use client"

import { authorizedFetch } from "@/components/crew/crew-data"
import type { AlertCondition } from "@/lib/listing-alert-condition"
import type { Level } from "@/lib/profile-completion"

// A „Szólunk, ha lesz szabad hely” feliratkozások kérései (app/api/listing-alerts). token: a levélből nyíló, belépés
// nélküli változat.

export type SavedAlert = AlertCondition & { id: string; createdAt: string }
export type AlertsState = { alerts: SavedAlert[]; level: Level | null }

// Ha a fiókban változik (új feliratkozás a regisztráció után, törlés a beállításokban), a nyitott oldalak frissülnek.
export const ALERTS_CHANGED = "listing-alerts-changed"

export async function alertsRequest(body: Record<string, unknown>, token?: string): Promise<AlertsState> {
  const init = { method: "POST", body: JSON.stringify({ ...body, token }) }
  const response = token ? await fetch("/api/listing-alerts", { ...init, headers: { "Content-Type": "application/json" } }) : await authorizedFetch("/api/listing-alerts", init)
  const result = (await response.json().catch(() => ({}))) as Partial<AlertsState> & { ok?: boolean; error?: string }
  if (!response.ok || !result.ok) throw new Error(result.error || "Az értesítéseidet nem sikerült betölteni. Próbáld újra.")
  return { alerts: result.alerts ?? [], level: result.level ?? null }
}

export function announceAlertsChanged() {
  window.dispatchEvent(new Event(ALERTS_CHANGED))
}
