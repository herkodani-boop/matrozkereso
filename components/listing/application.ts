import type { User } from "@supabase/supabase-js"
import { authorizedFetch } from "@/components/crew/crew-data"
import { forgetBrowseResults } from "@/components/listing/browse-memory"
import { askForPush } from "@/lib/push-client"
import { supabase } from "@/lib/supabase"

// A jelentkezés elküldése, és amit addig megőrzünk belőle. Belépés nélkül is megírható: a szöveget a böngésző tartja
// meg, regisztrációnál pedig a fiók is, mert a megerősítő levelet sokan másik böngészőben vagy eszközön nyitják meg.

const KEEP_MS = 7 * 86_400_000

// ----- Félbehagyott szöveg a böngészőben -----

export type ApplicationDraft = { role: string; text: string }

const draftKey = (listingId: string) => `jelentkezes:${listingId}`

export function saveDraft(listingId: string, draft: ApplicationDraft) {
  try {
    window.localStorage.setItem(draftKey(listingId), JSON.stringify({ ...draft, at: Date.now() }))
  } catch {
    // Privát ablakban nem tárolható; a szöveg addig marad meg, amíg az oldal nyitva van.
  }
}

export function readDraft(listingId: string): ApplicationDraft | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(draftKey(listingId)) ?? "null") as { role?: unknown; text?: unknown; at?: unknown } | null
    if (!saved || typeof saved.text !== "string" || Date.now() - Number(saved.at) > KEEP_MS) return null
    return { role: typeof saved.role === "string" ? saved.role : "", text: saved.text }
  } catch {
    return null
  }
}

export function clearDraft(listingId: string) {
  try {
    window.localStorage.removeItem(draftKey(listingId))
  } catch {
    // Ha nem tárolható, nincs mit törölni.
  }
}

// ----- Regisztráció közben megőrzött jelentkezés a fiókban -----

export type PendingApplication = { listingId: string; message: string | null }

// A fiók adatai ezen a lapon a régiek maradnak, ezért itt jegyezzük meg, amit már elküldtünk vagy elvetettünk.
const handled = new Set<string>()

export function readPendingApplication(user: Pick<User, "user_metadata"> | null | undefined): PendingApplication | null {
  const pending = user?.user_metadata?.pending_application as { listingId?: unknown; message?: unknown; at?: unknown } | null | undefined
  if (!pending || typeof pending.listingId !== "string" || handled.has(pending.listingId) || Date.now() - Number(pending.at) > KEEP_MS) return null
  return { listingId: pending.listingId, message: typeof pending.message === "string" ? pending.message : null }
}

export async function clearPendingApplication(listingId: string) {
  handled.add(listingId)
  const { error } = await supabase.auth.updateUser({ data: { pending_application: null } })
  if (error) console.error("A megőrzött jelentkezés törlési hibája:", error)
}

// ----- Küldés -----

// A betelt és a saját hirdetés üzenetét (23514) az adatbázis magyarul adja.
export function applyErrorMessage(error: { code?: string; message: string }) {
  if (error.code === "23505") return "Erre a hirdetésre már jelentkeztél."
  if (error.code === "23514") return error.message
  if (error.code === "42501") return "Erre a hirdetésre már nem lehet jelentkezni."
  return "A jelentkezést most nem sikerült elküldeni. Próbáld újra."
}

// A jelentkezés ekkor már mentve van; a levél hibája a jelentkezőt nem érinti.
async function notifyCaptain(applicationId: string) {
  try {
    const response = await authorizedFetch("/api/applications/notify-captain", { method: "POST", body: JSON.stringify({ applicationId }) })
    if (!response.ok) console.error("A kapitány értesítése nem sikerült:", await response.text())
  } catch (error) {
    console.error("A kapitány értesítése nem sikerült:", error)
  }
}

export async function sendApplication(listingId: string, userId: string, message: string | null): Promise<string> {
  const { data, error } = await supabase.from("applications").insert([{ ad_id: listingId, user_id: userId, message }]).select("id").single()
  // Ha két lapon van nyitva a hirdetés, a megerősítés után mindkettő elküldené: a második megkapja az elsőt.
  const existing = error?.code === "23505" ? await supabase.from("applications").select("id").eq("ad_id", listingId).eq("user_id", userId).maybeSingle() : null
  const id = data?.id ?? existing?.data?.id
  if (!id) {
    console.error("Jelentkezési hiba:", error)
    throw new Error(applyErrorMessage(error ?? { message: "" }))
  }
  clearDraft(listingId)
  forgetBrowseResults()
  if (!existing) void notifyCaptain(String(id))
  // A telefonos appban az első jelentkezés után kérjük a push-engedélyt (egyszer).
  void askForPush()
  return String(id)
}

// Függő jelentkezés visszavonása vagy elfogadott lemondása. Lemondáskor a szerver az eseményről is leveszi
// a jelentkezőt, és levélben szól a kapitánynak.
export async function withdrawApplication(applicationId: string): Promise<{ captainNotified: boolean }> {
  const response = await authorizedFetch("/api/applications/withdraw", { method: "POST", body: JSON.stringify({ applicationId }) })
  const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; captainNotified?: boolean }
  if (!response.ok || !result.ok) throw new Error(result.error || "A jelentkezés visszavonása nem sikerült.")
  forgetBrowseResults()
  return { captainNotified: result.captainNotified === true }
}
