import type { User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

// A profil első változata a regisztrációkor megadott adatokból (ezeket a fiók user_metadata mezője őrzi).
export function profileFromMetadata(user: Pick<User, "id" | "email" | "user_metadata">) {
  const metadata = user.user_metadata ?? {}
  return {
    id: user.id,
    email: user.email ?? null,
    full_name: text(metadata.full_name),
    phone: text(metadata.phone) || null,
    birthdate: text(metadata.birthdate) || null,
    role: metadata.role === "skipper" ? "skipper" : "mancsaft",
    level: text(metadata.level) || null,
  }
}

// Létrehozza a profilt, ha még nincs. A meglévőt nem írja felül, ezért minden belépéskor hívható: így annak
// is lesz profilja, aki a megerősítő levelet másik eszközön nyitotta meg.
export async function ensureProfile(user: User): Promise<boolean> {
  const { error } = await supabase
    .from("users")
    .upsert(profileFromMetadata(user), { onConflict: "id", ignoreDuplicates: true })
  if (error) console.error("Profil létrehozási hiba:", error)
  return !error
}

function parseOwnUrl(value: string | null, origin: string) {
  if (!value) return null
  try {
    const url = new URL(value, origin)
    return url.origin === origin ? url : null
  } catch {
    return null
  }
}

// Hová vigyük a megerősítés után. A cél a next paraméterben van; a saját levélsablonunk a teljes
// visszatérési címet adja át a redirect paraméterben, abban van benne a next. Külső címre nem enged.
export function confirmationNextPath(params: URLSearchParams, origin: string): string {
  const next = parseOwnUrl(params.get("redirect"), origin)?.searchParams.get("next") ?? params.get("next")
  const target = parseOwnUrl(next, origin)
  if (!target || /^\/(api|auth)(\/|$)/.test(target.pathname)) return "/"
  return `${target.pathname}${target.search}`
}
