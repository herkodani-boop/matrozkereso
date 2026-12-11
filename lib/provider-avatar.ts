import type { SupabaseClient, User } from "@supabase/supabase-js"

// A Google- vagy Facebook-fiók profilképét a saját tárolónkba másoljuk: a szolgáltató címe lejárhat, és a kép
// így a fiókkal együtt törlődik. A címet a fiók user_metadata mezője adja, amit a felhasználó is írhat, ezért
// csak a két szolgáltató képtárolójáról töltünk le, és minden átirányítást külön ellenőrzünk.
const ALLOWED_HOSTS = [/(^|\.)googleusercontent\.com$/, /(^|\.)fbsbx\.com$/, /(^|\.)fbcdn\.net$/, /^graph\.facebook\.com$/]
const MAX_BYTES = 2_000_000
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }

function allowedUrl(value: string | null): URL | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === "https:" && ALLOWED_HOSTS.some((host) => host.test(url.hostname)) ? url : null
  } catch {
    return null
  }
}

export function providerAvatarUrl(user: Pick<User, "user_metadata">): string | null {
  const metadata = user.user_metadata ?? {}
  const raw = typeof metadata.avatar_url === "string" ? metadata.avatar_url : typeof metadata.picture === "string" ? metadata.picture : null
  const url = allowedUrl(raw)
  if (!url) return null
  // A Google 96 képpontos képet ad; ugyanaz a cím nagyobb méretben is kérhető.
  return url.hostname.endsWith("googleusercontent.com") ? url.toString().replace(/=s\d+-c$/, "=s256-c") : url.toString()
}

async function download(start: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  let current = allowedUrl(start)
  for (let hop = 0; current && hop < 3; hop += 1) {
    const response = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(5000) })
    if (response.status >= 300 && response.status < 400) {
      current = allowedUrl(new URL(response.headers.get("location") ?? "", current).toString())
      continue
    }
    if (!response.ok) return null
    const type = (response.headers.get("content-type") ?? "").split(";")[0].trim()
    if (!TYPES[type]) return null
    const bytes = new Uint8Array(await response.arrayBuffer())
    return bytes.byteLength > 0 && bytes.byteLength <= MAX_BYTES ? { bytes, type } : null
  }
  return null
}

// Visszaadja a feltöltött kép nyilvános címét, vagy null-t, ha nincs mit átvenni. A hibát nem dobja tovább:
// a profilkép nem feltétele a regisztrációnak.
export async function copyProviderAvatar(adminClient: SupabaseClient, user: Pick<User, "id" | "user_metadata">): Promise<string | null> {
  const source = providerAvatarUrl(user)
  if (!source) return null
  try {
    const image = await download(source)
    if (!image) return null
    // Ugyanaz az elnevezés, mint a profil oldalán feltöltött képeknél: a fióktörlés az azonosító alapján találja meg.
    const path = `avatars/${user.id}-${Date.now()}.${TYPES[image.type]}`
    const { error } = await adminClient.storage.from("avatars").upload(path, image.bytes, { contentType: image.type })
    if (error) {
      console.error("Profilkép átvételi hiba:", error)
      return null
    }
    return adminClient.storage.from("avatars").getPublicUrl(path).data.publicUrl
  } catch (error) {
    console.error("Profilkép átvételi hiba:", error)
    return null
  }
}
