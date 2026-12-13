// Poszt kitétele a Matrózkereső Facebook-oldalára a Graph API-val, csak az admin oldal „Kiteszem” gombjára. Az oldal
// tokenje (META_PAGE_TOKEN) és azonosítója (FB_PAGE_ID) a Vercelben, titkos változóként van; a repóba nem kerülhet.

// A Graph API változata; a Meta két évig tartja életben, utána emelni kell.
const GRAPH_VERSION = "v27.0"
const TIMEOUT_MS = 20_000

export function facebookConfig() {
  const token = process.env.META_PAGE_TOKEN?.trim()
  const pageId = process.env.FB_PAGE_ID?.trim()
  const missing = [!token && "META_PAGE_TOKEN", !pageId && "FB_PAGE_ID"].filter(Boolean) as string[]
  return missing.length === 0 ? { ready: true as const, token: token!, pageId: pageId! } : { ready: false as const, reason: `Hiányzik a Vercelből: ${missing.join(", ")}. Addig a Másolás és a Kitettem gombbal tudod kitenni.` }
}

export type FacebookPost = { message: string; link?: string | null; imageUrl?: string | null }

// Képpel: fotóposzt, a szöveg végén a linkkel (a fotó alatt a link nem kap előnézetet). Kép nélkül: szöveg és link, a
// Facebook a link előnézetét mutatja. Visszaadja a poszt azonosítóját, vagy hibát dob magyar üzenettel.
export async function publishToFacebook(post: FacebookPost, fetcher: typeof fetch = fetch): Promise<string> {
  const config = facebookConfig()
  if (!config.ready) throw new Error(config.reason)
  const body = new URLSearchParams({ access_token: config.token })
  let endpoint: string
  if (post.imageUrl) {
    endpoint = `${config.pageId}/photos`
    body.set("url", post.imageUrl)
    body.set("caption", post.link && !post.message.includes(post.link) ? `${post.message}\n\n👉 ${post.link}` : post.message)
  } else {
    endpoint = `${config.pageId}/feed`
    body.set("message", post.message)
    if (post.link) body.set("link", post.link)
  }
  const response = await fetcher(`https://graph.facebook.com/${GRAPH_VERSION}/${endpoint}`, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) })
  const result = (await response.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string; code?: number } }
  if (!response.ok || result.error) {
    const code = result.error?.code
    const hint = code === 190 ? "lejárt vagy érvénytelen az oldal tokenje" : code === 200 || code === 10 ? "a tokennek nincs posztolási joga az oldalon" : result.error?.message ?? `HTTP ${response.status}`
    throw new Error(`A Facebook nem fogadta el a posztot (${hint}).`)
  }
  const id = result.post_id ?? result.id
  if (!id) throw new Error("A Facebook nem adott vissza poszt-azonosítót.")
  return id
}

// A poszt címe az oldalon (oldalazonosító_posztazonosító alakú azonosítóból).
export function facebookPostUrl(postId: string) {
  const [page, post] = postId.split("_")
  return post ? `https://www.facebook.com/${page}/posts/${post}` : `https://www.facebook.com/${postId}`
}
