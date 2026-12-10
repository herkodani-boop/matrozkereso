import { NextResponse, type NextRequest } from "next/server"
import { apiError, requireUser } from "@/lib/api-request"
import { sendWelcomeEmail } from "@/lib/welcome-email"

// Üdvözlő levél a regisztráció után. Fiókonként egyszer megy ki: a küldés idejét a fiók app_metadata
// mezője őrzi, amelyet csak a szerver írhat.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "Az üdvözlő levél küldéséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  if (!user.email) return apiError("A fiókhoz nem tartozik e-mail-cím.", 400)
  if (user.app_metadata?.welcome_sent_at) return NextResponse.json({ ok: true, emailSent: false })

  const { error } = await adminClient.auth.admin.updateUserById(user.id, {
    app_metadata: { welcome_sent_at: new Date().toISOString() },
  })
  if (error) {
    console.error("Üdvözlő levél megjelölési hiba:", error)
    return apiError("Az üdvözlő levelet most nem sikerült elküldeni.", 500)
  }

  const fullName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : ""
  const emailSent = await sendWelcomeEmail({ email: user.email, fullName: fullName || user.email.split("@")[0] })
  return NextResponse.json({ ok: true, emailSent })
}
