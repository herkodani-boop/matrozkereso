import type { SupabaseClient } from "@supabase/supabase-js"
import { authErrorMessage } from "@/lib/auth-messages"

// Az e-mail-cím módosítása: a Supabase a mostani és az új címre is levelet küld („Secure email change”),
// és a cím csak akkor változik meg, ha mindkét levél linkjét megnyitották.

export function newEmailError(current: string, next: string): string | null {
  const value = next.trim()
  if (!value) return "Add meg az új e-mail-címet."
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return "Ez nem tűnik érvényes e-mail-címnek."
  if (value.toLowerCase() === current.trim().toLowerCase()) return "Ez a mostani címed."
  return null
}

export function emailChangeErrorMessage(error: unknown): string {
  const { code, message } = (error && typeof error === "object" ? error : {}) as { code?: unknown; message?: unknown }
  if (code === "email_exists" || (typeof message === "string" && /already (been )?registered/i.test(message))) {
    return "Ezzel az e-mail-címmel már van fiók. Adj meg másikat."
  }
  return authErrorMessage(error, "A leveleket most nem sikerült elküldeni. Próbáld újra.")
}

export type EmailChangeResult =
  | { state: "done"; email: string }
  // Az egyik levél linkje elfogadva, a másik még hátra van.
  | { state: "half" }
  // A link nem érvényes; ha be van jelentkezve, az `email` a mostani címe.
  | { state: "invalid"; email: string | null }

export async function confirmEmailChange(client: SupabaseClient, tokenHash: string | null): Promise<EmailChangeResult> {
  if (tokenHash) {
    const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: "email_change" })
    if (!error) {
      // Az első megerősítésre nem jön munkamenet, csak a másodikra.
      return data.session?.user.email ? { state: "done", email: data.session.user.email } : { state: "half" }
    }
    console.error("E-mail-cím módosításának hibája:", error)
  }
  const { data } = await client.auth.getUser()
  return { state: "invalid", email: data.user?.email ?? null }
}
