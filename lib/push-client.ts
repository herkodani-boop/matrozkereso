// Push-értesítés a telefonos alkalmazásban, a lap oldaláról (elesites.md 4.8, 3. lépés). A natív rész a
// @capacitor-firebase/messaging bővítmény (mobile/); a lap a Capacitor hídján át hívja, külön csomag nélkül.
// A szerveroldal: lib/push.ts, app/api/push/devices.
//
// - Engedélyt nem induláskor kérünk, hanem az első jelentkezés vagy csapatba lépés után (askForPush), egyszer.
// - Ha az engedély megvan, belépéskor és minden indításkor elküldjük az azonosítót a szervernek (registerPush).
// - Kijelentkezéskor töröljük (forgetPush), hogy a telefon ne kapja tovább a másik fiók értesítéseit.
import { capacitorBridge, nativeAppIsTest, nativePlatform, nativePluginAvailable } from "@/lib/native-app"
import { supabase } from "@/lib/supabase"

export const PUSH_PLUGIN = "FirebaseMessaging"

const ASKED_KEY = "matroz-push-asked"
const TOKEN_KEY = "matroz-push-token"

type PermissionState = "granted" | "denied" | "prompt" | "prompt-with-rationale"

export function pushAvailable() {
  return nativePlatform() !== null && nativePluginAvailable(PUSH_PLUGIN)
}

async function call<T>(method: string, options: Record<string, unknown> = {}): Promise<T> {
  const bridge = capacitorBridge()
  if (!bridge?.nativePromise) throw new Error("Nem az alkalmazásban fut.")
  return (await bridge.nativePromise(PUSH_PLUGIN, method, options)) as T
}

async function permission(): Promise<PermissionState> {
  return (await call<{ receive: PermissionState }>("checkPermissions")).receive
}

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// Elküldi a telefon azonosítóját a szervernek, ha van engedély és belépett felhasználó. Hibát nem dob.
export async function registerPush(knownToken?: string) {
  try {
    if (!pushAvailable() || (await permission()) !== "granted") return false
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) return false
    const token = knownToken ?? (await call<{ token: string }>("getToken")).token
    if (!token) return false
    const response = await fetch("/api/push/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ token, platform: nativePlatform(), variant: nativeAppIsTest() ? "teszt" : "eles" }),
    })
    if (!response.ok) throw new Error(await response.text())
    storage()?.setItem(TOKEN_KEY, token)
    return true
  } catch (error) {
    console.error("A push-értesítés regisztrációja nem sikerült:", error)
    return false
  }
}

// Kijelentkezés után: a szerver elfelejti ezt a telefont. A belépés már nincs meg, ezért az azonosító a kulcs.
export async function forgetPush() {
  const token = storage()?.getItem(TOKEN_KEY)
  if (!token) return
  storage()?.removeItem(TOKEN_KEY)
  try {
    await fetch("/api/push/devices", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
  } catch (error) {
    console.error("A push-azonosító törlése nem sikerült:", error)
  }
}

// Az első jelentkezés vagy csapatba lépés után: a telefon saját engedélykérő ablaka, egyszer. Ha az engedély már
// megvan, csak regisztrál.
export async function askForPush() {
  try {
    if (!pushAvailable()) return
    const state = await permission()
    if (state === "granted") {
      await registerPush()
      return
    }
    if (state === "denied" || storage()?.getItem(ASKED_KEY)) return
    storage()?.setItem(ASKED_KEY, new Date().toISOString())
    // Előbb látszódjon a sikeres jelentkezés vagy csatlakozás, utána jöjjön a kérdés.
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const result = await call<{ receive: PermissionState }>("requestPermissions")
    if (result.receive === "granted") await registerPush()
  } catch (error) {
    console.error("A push-engedély kérése nem sikerült:", error)
  }
}

// A Profilom kapcsolójáról: engedélykérés (ha még lehet) és regisztráció. Hamis, ha a telefon tiltja.
export async function enablePush() {
  try {
    if (!pushAvailable()) return false
    let state = await permission()
    if (state !== "granted" && state !== "denied") state = (await call<{ receive: PermissionState }>("requestPermissions")).receive
    if (state !== "granted") return false
    await registerPush()
    return true
  } catch (error) {
    console.error("A push-értesítés bekapcsolása nem sikerült:", error)
    return false
  }
}

// Az értesítés adataiból az oldalon belüli cím, amit a koppintás megnyit.
export function pushTarget(data: unknown): string | null {
  const url = (data as { url?: unknown } | null)?.url
  return typeof url === "string" && /^\/(?!\/)[^\s\\]*$/.test(url) ? url : null
}

export type ReceivedPush = { title: string; body: string; url: string | null }

// A bővítmény eseményei: koppintás az értesítésre, értesítés nyitott appban, új azonosító. Leiratkozó függvényt ad.
export function listenToPush(handlers: { open: (url: string) => void; received: (push: ReceivedPush) => void }) {
  const bridge = capacitorBridge()
  if (!pushAvailable() || !bridge?.addListener) return () => {}
  type Notification = { title?: string; body?: string; data?: unknown }
  const listeners = [
    bridge.addListener(PUSH_PLUGIN, "notificationActionPerformed", (event) => {
      const url = pushTarget((event as { notification?: Notification } | null)?.notification?.data)
      if (url) handlers.open(url)
    }),
    bridge.addListener(PUSH_PLUGIN, "notificationReceived", (event) => {
      const notification = (event as { notification?: Notification } | null)?.notification
      if (!notification?.title) return
      handlers.received({ title: notification.title, body: notification.body ?? "", url: pushTarget(notification.data) })
    }),
    bridge.addListener(PUSH_PLUGIN, "tokenReceived", (event) => {
      const token = (event as { token?: unknown } | null)?.token
      if (typeof token === "string" && token) void registerPush(token)
    }),
  ]
  return () => {
    for (const listener of listeners) void listener.remove()
  }
}
