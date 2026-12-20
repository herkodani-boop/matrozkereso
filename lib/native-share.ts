// Link megosztása a telefon saját megosztó ablakával (elesites.md 4.8, 4. lépés). Három út van, ebben a sorrendben:
// 1. az appban a Capacitor Share bővítménye (mobile/: @capacitor/share) – Androidon a webnézet nem ismeri a
//    navigator.share-t, iPhone-on ez a megbízhatóbb;
// 2. böngészőben a navigator.share (érintőképernyős telefon, lásd canShareLink);
// 3. ha egyik sincs, a hívó a link másolására tér át.
import { capacitorBridge, nativePlatform, nativePluginAvailable } from "@/lib/native-app"

export const NATIVE_SHARE_PLUGIN = "Share"

export type ShareData = { title: string; text: string; url: string }

// Az appban a natív megosztó van-e (a régebbi appváltozatokban a bővítmény még nincs meg).
export function nativeShareAvailable() {
  return nativePlatform() !== null && nativePluginAvailable(NATIVE_SHARE_PLUGIN)
}

// Van-e a készüléknek saját megosztója. Gépen nem: ott a link másolása a kényelmes.
export function canShareLink() {
  if (typeof navigator === "undefined") return false
  if (nativeShareAvailable()) return true
  return typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches
}

// A Capacitor a megosztó bezárását „Share canceled” hibával jelzi (kód nélkül).
function isNativeCancel(error: unknown) {
  const message = typeof error === "string" ? error : (error as { message?: unknown } | null)?.message
  return typeof message === "string" && /cancel/i.test(message)
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError"
}

// Igaz, ha a megosztó megnyílt (a bezárása nem hiba); hamis, ha nem sikerült megnyitni, ilyenkor másolni kell.
export async function shareLink({ title, text, url }: ShareData): Promise<boolean> {
  const bridge = capacitorBridge()
  if (nativeShareAvailable() && bridge?.nativePromise) {
    try {
      await bridge.nativePromise(NATIVE_SHARE_PLUGIN, "share", { title, text, url, dialogTitle: title })
      return true
    } catch (error) {
      if (isNativeCancel(error)) return true
      console.error("A natív megosztás hibája:", error)
      // Tovább a navigator.share-re, ha van.
    }
  }
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false
  try {
    await navigator.share({ title, text, url })
    return true
  } catch (error) {
    return isAbort(error)
  }
}
