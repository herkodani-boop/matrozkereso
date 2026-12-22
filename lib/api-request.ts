import { NextResponse, type NextRequest } from "next/server"
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js"

// Közös lépések a szerveroldali végpontokhoz: ki hívja, és mit küldött.

export type ApiContext = { user: User; adminClient: SupabaseClient; supabaseUrl: string }

export function apiError(error: string, status: number, code?: string) {
  return NextResponse.json(code ? { code, error } : { error }, { status })
}

// Megkerüli az adatbázis jogosultsági szabályait: csak szerveroldalon, és csak nyilvános vagy már ellenőrzött adathoz.
export function createAdminClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  return supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null
}

// Bejelentkezés nélküli olvasás a szerveren: pontosan azt látja, amit egy vendég (az adatbázis szabályai érvényesek).
export function createPublicClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  return supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null
}

// A hívó nevében: az adatbázis szabályai és az auth.uid() az ő fiókjára érvényesek. A requireUser után hívandó.
export function createCallerClient(request: NextRequest): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: request.headers.get("authorization") ?? "" } },
  })
}

// A hívót a Bearer token azonosítja. Az adminClient megkerüli az adatbázis jogosultsági szabályait,
// ezért a jogosultságot minden végpontnak magának kell ellenőriznie.
export async function requireUser(
  request: NextRequest,
  signInMessage = "Ehhez be kell jelentkezned.",
): Promise<{ context: ApiContext; response?: never } | { context?: never; response: NextResponse }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return { response: apiError("Hiányzó Supabase konfiguráció.", 500) }
  }

  const authorization = request.headers.get("authorization")
  const accessToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null
  if (!accessToken) return { response: apiError(signInMessage, 401) }

  const { data: { user }, error } = await createClient(supabaseUrl, supabaseAnonKey).auth.getUser(accessToken)
  if (error || !user) {
    return { response: apiError("Érvénytelen vagy lejárt bejelentkezés.", 401, "SESSION_INVALID") }
  }

  return { context: { user, adminClient: createClient(supabaseUrl, serviceRoleKey), supabaseUrl } }
}

export async function readJsonBody(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

// Az azonosítók uuid típusúak; más alakú értékre az adatbázis hibát adna, ezért előbb kiszűrjük.
export function readUuid(value: unknown): string | null {
  const id = typeof value === "string" ? value.trim() : ""
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null
}

// A beágyazott lekérdezés egy sort objektumként vagy egyelemű tömbként is visszaadhat.
export function firstRow<T>(value: T | T[] | null | undefined): T | null {
  return (Array.isArray(value) ? value[0] : value) ?? null
}

export type OwnBoat = { id: string; name: string | null; image_url: string | null; user_id: string }

// A hajó, ha a hívó a kapitánya; másnak null. Adatbázishibánál kivételt dob.
export async function findOwnBoat(adminClient: SupabaseClient, boatId: string, userId: string): Promise<OwnBoat | null> {
  const { data, error } = await adminClient
    .from("boats")
    .select("id, name, image_url, user_id")
    .eq("id", boatId)
    .eq("user_id", userId)
    .eq("is_deleted", false)
    .maybeSingle()
  if (error) throw error
  return data as OwnBoat | null
}
