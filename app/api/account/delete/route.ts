import { NextResponse, type NextRequest } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { apiError, requireUser } from "@/lib/api-request"
import { revokeAppleSignIn } from "@/lib/apple-signin"

const FILE_PAGE_SIZE = 100

// A felhasználó feltöltött képei: a fájlnevük az azonosítójával kezdődik. A profilban és a hajónál tárolt
// címekre nem támaszkodunk, mert azokban a korábban lecserélt képek nincsenek benne.
async function removeOwnFiles(adminClient: SupabaseClient, bucket: "avatars" | "boats", userId: string) {
  const storage = adminClient.storage.from(bucket)
  const paths: string[] = []
  for (let offset = 0; ; offset += FILE_PAGE_SIZE) {
    const { data, error } = await storage.list(bucket, { limit: FILE_PAGE_SIZE, offset, search: userId })
    if (error) throw error
    paths.push(...data.filter((file) => file.name.startsWith(`${userId}-`)).map((file) => `${bucket}/${file.name}`))
    if (data.length < FILE_PAGE_SIZE) break
  }
  if (paths.length === 0) return
  const { error } = await storage.remove(paths)
  if (error) throw error
}

// Fióktörlés az adatkezelési tájékoztató szerint: a profil és minden hozzá tartozó adat azonnal törlődik.
// A csapattagságok, az eseményekre adott válaszok és az értesítések a profillal és a fiókkal együtt tűnnek el.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A fiók törléséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const fail = (step: string, error: unknown) => {
    console.error(`Fióktörlés, ${step}:`, error)
    return apiError("A fiókodat most nem sikerült törölni. Próbáld újra, vagy írj a matrozkereso@gmail.com címre.", 500)
  }

  const { data: boats, error: boatsError } = await adminClient.from("boats").select("id").eq("user_id", user.id)
  if (boatsError) return fail("hajók lekérdezése", boatsError)
  const boatIds = (boats ?? []).map((boat) => String(boat.id))

  const [ownAdsResult, boatAdsResult] = await Promise.all([
    adminClient.from("ads").select("id").eq("user_id", user.id),
    boatIds.length > 0 ? adminClient.from("ads").select("id").in("boat_id", boatIds) : Promise.resolve({ data: [], error: null }),
  ])
  const adsError = ownAdsResult.error ?? boatAdsResult.error
  if (adsError) return fail("hirdetések lekérdezése", adsError)
  const adIds = Array.from(new Set([...(ownAdsResult.data ?? []), ...(boatAdsResult.data ?? [])].map((ad) => String(ad.id))))

  // A sorrend számít: előbb ami másra hivatkozik. Az események a hajó előtt törlődnek, így a csapat még a
  // hajó nevével kapja meg az értesítést az elmaradásukról.
  const email = user.email?.trim().toLowerCase() ?? ""
  const steps: [string, () => PromiseLike<{ error: unknown }>][] = [
    ["jelentkezések a hirdetéseire", () => (adIds.length > 0 ? adminClient.from("applications").delete().in("ad_id", adIds) : Promise.resolve({ error: null }))],
    ["saját jelentkezések", () => adminClient.from("applications").delete().eq("user_id", user.id)],
    ["hirdetések", () => (adIds.length > 0 ? adminClient.from("ads").delete().in("id", adIds) : Promise.resolve({ error: null }))],
    ["események", () => (boatIds.length > 0 ? adminClient.from("boat_events").delete().in("boat_id", boatIds) : Promise.resolve({ error: null }))],
    ["hajók", () => (boatIds.length > 0 ? adminClient.from("boats").delete().in("id", boatIds) : Promise.resolve({ error: null }))],
    ["visszajelzések", () => adminClient.from("test_feedback").delete().eq("user_id", user.id)],
    // Az e-mail-címére szóló, még el nem fogadott meghívók.
    ["meghívók", () => (email ? adminClient.from("boat_team_invitations").delete().eq("invitee_email", email) : Promise.resolve({ error: null }))],
    ["függő csapattagságok", () => (email ? adminClient.from("boat_team_members").delete().eq("email", email) : Promise.resolve({ error: null }))],
  ]
  for (const [step, run] of steps) {
    const { error } = await run()
    if (error) return fail(step, error)
  }

  // Ha a képek törlése elakad, a fióktörlés megy tovább; a megmaradt fájlokat a napló alapján kézzel lehet eltávolítani.
  for (const bucket of ["boats", "avatars"] as const) {
    await removeOwnFiles(adminClient, bucket, user.id).catch((error) => {
      console.error(`Fióktörlés: a(z) ${bucket} képek törlése nem sikerült (${user.id}):`, error)
    })
  }

  const { error: profileError } = await adminClient.from("users").delete().eq("id", user.id)
  if (profileError) return fail("profil", profileError)

  // Az App Store szabálya: az Apple-belépést az Apple-nél is vissza kell vonni. A mentett token a fiókkal együtt
  // törlődik, ezért előtte. Ha nem sikerül, a törlés megy tovább (a gondot a revokeAppleSignIn naplózza).
  await revokeAppleSignIn(adminClient, user)

  const { error: accountError } = await adminClient.auth.admin.deleteUser(user.id)
  if (accountError) return fail("fiók", accountError)

  return NextResponse.json({ ok: true })
}
