import { NextResponse, type NextRequest } from "next/server"
import { apiError, requireUser } from "@/lib/api-request"
import { sendWelcomeOnce } from "@/lib/welcome-email"

// Üdvözlő levél az e-mail-cím megerősítése után. Fiókonként egyszer megy ki (lib/welcome-email.ts).
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "Az üdvözlő levél küldéséhez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  if (!user.email) return apiError("A fiókhoz nem tartozik e-mail-cím.", 400)
  const result = await sendWelcomeOnce(adminClient, user)
  if (!result.ok) return apiError("Az üdvözlő levelet most nem sikerült elküldeni.", 500)
  return NextResponse.json({ ok: true, emailSent: result.emailSent })
}
