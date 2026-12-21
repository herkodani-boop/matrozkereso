import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, requireUser } from "@/lib/api-request"
import { appleSubject, exchangeAppleCode, isAppleClientId, readAppleKey } from "@/lib/apple-signin"

// Az iPhone-os app az Apple-belépés után ide küldi az authorizationCode-ot (lib/native-auth.ts). A szerver beváltja
// refresh tokenre, és elmenti, hogy fióktörléskor az Apple-nél is vissza lehessen vonni (lib/apple-signin.ts).
// A belépést ez nem akasztja meg: az app a hibát csak naplózza.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request)
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const code = typeof body?.code === "string" ? body.code.trim() : ""
  const clientId = body?.clientId
  if (!code || code.length > 1000 || !isAppleClientId(clientId)) return apiError("Hibás kérés.", 400)

  const subject = appleSubject(user)
  if (!subject) return apiError("Ez a fiók nem Apple-lel lépett be.", 400)

  const key = readAppleKey()
  if (!key) {
    console.error(`Apple-token: hiányzik az APPLE_SIWA_KEY_ID vagy az APPLE_SIWA_KEY_P8, a token nincs mentve (${user.id}).`)
    return apiError("Az Apple-kulcs nincs beállítva.", 503)
  }

  let exchange: Awaited<ReturnType<typeof exchangeAppleCode>>
  try {
    exchange = await exchangeAppleCode(key, clientId, code, subject)
  } catch (error) {
    console.error(`Apple-token: a kód beváltása nem sikerült (${user.id}):`, error)
    return apiError("Az Apple most nem válaszolt.", 502)
  }
  if (!exchange.ok) {
    console.error(`Apple-token: a kód beváltása nem sikerült (${user.id}): ${exchange.reason}`)
    return apiError("Az Apple nem fogadta el a kódot.", 400)
  }

  const { error } = await adminClient.from("apple_signin_tokens").upsert(
    { user_id: user.id, client_id: clientId, apple_sub: subject, refresh_token: exchange.refreshToken, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  )
  if (error) {
    console.error(`Apple-token: a mentés nem sikerült (${user.id}):`, error)
    return apiError("A mentés nem sikerült.", 500)
  }
  return NextResponse.json({ ok: true })
}
