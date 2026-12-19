import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, firstRow, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { loadApplicationEmailContext, sendApplicationRejectedEmail } from "@/lib/application-emails"
import { claimEmailQuota } from "@/lib/email-quota"
import { sendPushes } from "@/lib/push"
import { applicationDecisionPush } from "@/lib/push-messages"

// A kapitány döntése, ha nem elfogadás: elutasítás ("reject") vagy egy elutasítás visszavonása ("reopen").
// Az elfogadás az /api/applications/accept, az elfogadás visszavonása a revoke_application_contact függvény.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A döntéshez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const applicationId = readUuid(body?.applicationId)
  const decision = body?.decision
  if (!applicationId || (decision !== "reject" && decision !== "reopen")) {
    return apiError("Érvénytelen kérés.", 400)
  }

  const { data: application, error: applicationError } = await adminClient
    .from("applications")
    .select("id, ad:ads(user_id)")
    .eq("id", applicationId)
    .maybeSingle()
  if (applicationError) {
    console.error("Jelentkezés lekérdezési hiba döntéskor:", applicationError)
    return apiError("A jelentkezést nem sikerült betölteni.", 500)
  }
  if (!application) return apiError("A jelentkezés nem található. Lehet, hogy közben visszavonták.", 404)

  const ad = firstRow(application.ad as { user_id: string } | { user_id: string }[] | null)
  if (ad?.user_id !== user.id) return apiError("Nincs jogosultságod ehhez a jelentkezéshez.", 403)

  const { data: updated, error: updateError } = await adminClient
    .from("applications")
    .update(
      decision === "reject"
        ? { status: "rejected" }
        : {
            status: "pending",
            captain_contact_shared_at: null,
            captain_contact_name: null,
            captain_contact_email: null,
            captain_contact_phone: null,
          },
    )
    .eq("id", applicationId)
    .eq("status", decision === "reject" ? "pending" : "rejected")
    .select("id")
    .maybeSingle()
  // A letiltott jelentkező elutasított jelentkezése nem kerül vissza (prevent_blocked_application).
  if (updateError?.code === "23514") return apiError("Őt letiltottad. Ha mégis elbírálnád, előbb oldd fel a Profilomban, a Letiltott felhasználók között.", 409)
  if (updateError) {
    console.error("Jelentkezési döntés mentési hiba:", updateError)
    return apiError("A döntést nem sikerült menteni.", 500)
  }
  if (!updated) return apiError("A jelentkezés állapota időközben megváltozott. Frissítsd az oldalt.", 409)

  // A döntés már mentve van; az értesítő hibája nem fordítja vissza.
  let emailSent = false
  if (decision === "reject") {
    const context = await loadApplicationEmailContext(adminClient, applicationId)
    if (context) {
      const push = applicationDecisionPush(context.applicant.id, "rejected", { id: applicationId, listingTitle: context.listingTitle, boatName: context.boatName })
      after(() => sendPushes(adminClient, [push]))
    }
    if (context?.applicant.email && (await claimEmailQuota(adminClient, user.id, "application-update"))) {
      emailSent = await sendApplicationRejectedEmail({
        email: context.applicant.email,
        applicantName: context.applicant.name,
        listingTitle: context.listingTitle,
        boatName: context.boatName,
      })
    }
  }

  return NextResponse.json({ ok: true, emailSent })
}
