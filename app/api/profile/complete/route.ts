import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, requireUser } from "@/lib/api-request"
import { readCompletionInput, validateCompletion } from "@/lib/profile-completion"
import { moderate } from "@/lib/moderation"
import { copyProviderAvatar } from "@/lib/provider-avatar"
import { sendWelcomeOnce } from "@/lib/welcome-email"

export const maxDuration = 60

// A Google- vagy Facebook-belépéssel létrejött fiók regisztrációs adatai (telefonszám, születési dátum,
// tapasztalat, ÁSZF). A szerver is ellenőriz, és csak ő jelölheti késznek a profilt (app_metadata), így a
// kiegészítő oldal nem kerülhető meg.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A profil kiegészítéséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  if (!body) return apiError("Érvénytelen kérés.", 400)
  const input = readCompletionInput(body)
  const errors = validateCompletion(input)
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: "Néhány adat hiányzik vagy hibás.", errors }, { status: 400 })
  }

  const { data: existing, error: readError } = await adminClient
    .from("users")
    .select("avatar_url, role")
    .eq("id", user.id)
    .maybeSingle()
  if (readError) {
    console.error("Profil olvasási hiba:", readError)
    return apiError("A profilodat most nem sikerült elmenteni. Próbáld újra.", 500)
  }

  // Akinek már van hajója vagy kapitányként indult, kapitány marad.
  const role = existing?.role === "skipper" || input.skipper ? "skipper" : "mancsaft"
  const level = role === "skipper" ? null : input.level
  const avatarUrl = existing?.avatar_url ?? (await copyProviderAvatar(adminClient, user))

  const { error: profileError } = await adminClient.from("users").upsert(
    {
      id: user.id,
      email: user.email ?? null,
      full_name: input.fullName,
      phone: input.phone,
      birthdate: input.birthdate,
      role,
      level,
      avatar_url: avatarUrl,
    },
    { onConflict: "id" },
  )
  if (profileError) {
    console.error("Profil mentési hiba:", profileError)
    return apiError("A profilodat most nem sikerült elmenteni. Próbáld újra.", 500)
  }

  const now = new Date().toISOString()
  const { error: accountError } = await adminClient.auth.admin.updateUserById(user.id, {
    user_metadata: { full_name: input.fullName, phone: input.phone, birthdate: input.birthdate, role, level, terms_accepted_at: now },
    app_metadata: { profile_completed_at: now },
  })
  if (accountError) {
    console.error("Profil kiegészítés jelölési hiba:", accountError)
    return apiError("A profilodat most nem sikerült elmenteni. Próbáld újra.", 500)
  }

  // Claude a háttérben megnézi a nevet és a Google-ból átvett profilképet (lib/moderation.ts).
  const deadline = Date.now() + 55_000
  after(async () => {
    await moderate(adminClient, "profile", user.id, { deadline })
    await moderate(adminClient, "avatar", user.id, { deadline })
  })

  // Aki egy csapat meghívó linkjéről érkezett, hamarosan a csapattól kap levelet; neki nem kell külön üdvözlés.
  const next = typeof body.next === "string" ? body.next : ""
  if (!next.startsWith("/csatlakozas/")) await sendWelcomeOnce(adminClient, user, input.fullName)

  return NextResponse.json({ ok: true })
}
