// Natív belépés a telefonos alkalmazásban (elesites.md 4.8, 2. lépés). A Google a beágyazott böngészőben (az app
// webnézetében) tiltja a belépést, ezért a telefon saját ablaka kéri el a Google- vagy Apple-azonosítót (ID token),
// és a Supabase azzal léptet be (signInWithIdToken). A natív rész: NativeAuth bővítmény
// (mobile/android/.../NativeAuthPlugin.java, mobile/ios/App/App/NativeAuthPlugin.swift).
//
// Az ismétlés elleni védelem: a nonce. Az app a véletlen érték SHA-256 kivonatát adja a Google-nek vagy az Apple-nek,
// az az azonosítóba írja; a Supabase a nyers értékből számolja ki újra, és összeveti.
import { capacitorBridge, nativeAppIsTest, nativePlatform, nativePluginAvailable } from "@/lib/native-app"
import { supabase } from "@/lib/supabase"

export type NativeLoginProvider = "google" | "apple"

export const NATIVE_AUTH_PLUGIN = "NativeAuth"

// A Google Cloud „matrozkereso” projektjének kliensei (nem titkosak). Androidon a webes kliens azonosítója kell
// (serverClientId): az azonosító ennek szól, és ez van a Supabase-ben is. Az androidos klienseket (csomagnév +
// aláírás ujjlenyomata) a Google csak ellenőrzésre használja. iPhone-on az app saját iOS-es klienssel kér, ennek az
// azonosítója is fel van véve a Supabase Google-szolgáltatójának „Client IDs” mezőjébe.
export const GOOGLE_WEB_CLIENT_ID = "707971377324-09c68j16vl001bk8b57oinfnre30s66a.apps.googleusercontent.com"
export const GOOGLE_IOS_CLIENT_IDS = {
  eles: "707971377324-hcndl3cedv77dt43k0qdo96d8ctnqsil.apps.googleusercontent.com",
  teszt: "707971377324-pn887i0qlq34a25vhlb06609vijiff79.apps.googleusercontent.com",
} as const

// A mostani app iOS-es Google-kliense (üres, amíg nincs felvéve: addig iPhone-on nem látszik a Google-gomb).
export function googleIosClientId(): string {
  return GOOGLE_IOS_CLIENT_IDS[nativeAppIsTest() ? "teszt" : "eles"]
}

export function nativeLoginAvailable() {
  return nativePlatform() !== null && nativePluginAvailable(NATIVE_AUTH_PLUGIN)
}

export type NativeLoginResult = { status: "signed-in" } | { status: "cancelled" } | { status: "failed"; error: unknown }

// authorizationCode és clientId csak az Apple-belépésnél jön (a 2026 decemberi iOS-építéstől): a fióktörléskori
// visszavonáshoz kell (lib/apple-signin.ts). A régebbi app nem küldi, akkor a következő belépéskor pótlódik.
type NativeTokens = { idToken?: string; givenName?: string; familyName?: string; authorizationCode?: string; clientId?: string }

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export async function createNonce() {
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)))
  const hashed = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw))))
  return { raw, hashed }
}

// A szerver beváltja a kódot refresh tokenre (/api/auth/apple-token). A belépést nem akasztja meg, ha nem sikerül.
async function saveAppleAuthorization(code: string, clientId: string | undefined, accessToken: string) {
  try {
    const response = await fetch("/api/auth/apple-token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ code, clientId }),
      keepalive: true,
    })
    if (!response.ok) console.error("Az Apple-belépés mentése nem sikerült:", response.status, await response.text().catch(() => ""))
  } catch (error) {
    console.error("Az Apple-belépés mentése nem sikerült:", error)
  }
}

function isCancelled(error: unknown) {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "CANCELLED"
}

// Belépteti a felhasználót a böngészős Supabase-kliensben (a munkamenet a sütikbe kerül, mint a webes belépésnél).
// A folytatás (profil, félbehagyott jelentkezés, profil kiegészítése) az /auth/callback oldalon történik.
export async function nativeSocialLogin(provider: NativeLoginProvider): Promise<NativeLoginResult> {
  const bridge = capacitorBridge()
  const platform = nativePlatform()
  if (!bridge?.nativePromise || !platform) return { status: "failed", error: new Error("Nem az alkalmazásban fut.") }

  try {
    const nonce = await createNonce()
    let options: Record<string, unknown>
    if (provider === "apple") {
      options = { nonce: nonce.hashed }
    } else {
      const clientId = platform === "ios" ? googleIosClientId() : undefined
      if (platform === "ios" && !clientId) return { status: "failed", error: new Error("Nincs iOS-es Google-kliens.") }
      options = { clientId, serverClientId: GOOGLE_WEB_CLIENT_ID, nonce: nonce.hashed }
    }

    const tokens = (await bridge.nativePromise(NATIVE_AUTH_PLUGIN, provider, options)) as NativeTokens | null
    if (!tokens?.idToken) return { status: "failed", error: new Error("A telefon nem adott azonosítót.") }

    const { data, error } = await supabase.auth.signInWithIdToken({ provider, token: tokens.idToken, nonce: nonce.raw })
    if (error || !data.user) return { status: "failed", error: error ?? new Error("Nincs felhasználó.") }

    if (provider === "apple" && tokens.authorizationCode && data.session) {
      await saveAppleAuthorization(tokens.authorizationCode, tokens.clientId, data.session.access_token)
    }

    // Az Apple a nevet csak az első belépéskor adja át, és nem az azonosítóban: a fiók adataiba mi írjuk be.
    const fullName = [tokens.familyName, tokens.givenName].filter((part) => part?.trim()).join(" ").trim()
    const metadata = data.user.user_metadata ?? {}
    if (provider === "apple" && fullName && !metadata.full_name) {
      const updated = await supabase.auth.updateUser({ data: { full_name: fullName } })
      if (updated.error) console.error("Az Apple-fiók nevének mentési hibája:", updated.error)
    }
    return { status: "signed-in" }
  } catch (error) {
    if (isCancelled(error)) return { status: "cancelled" }
    return { status: "failed", error }
  }
}
