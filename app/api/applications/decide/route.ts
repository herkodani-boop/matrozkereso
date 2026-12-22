import { after, NextResponse, type NextRequest } from "next/server"
import { apiError, createCallerClient, firstRow, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { loadApplicationEmailContext, sendApplicationRejectedEmail, sendApplicationRevokedEmail } from "@/lib/application-emails"
import { claimEmailQuota } from "@/lib/email-quota"
import { findListingEventId, type ListingEventRow } from "@/lib/listing-event"
import { sendPushes } from "@/lib/push"
import { applicationDecisionPush } from "@/lib/push-messages"
import { cancelTeamInvitation } from "@/lib/team-invitation"

type AdRow = ListingEventRow & { user_id: string }

const STATUS_CHANGED = "A jelentkezés állapota időközben megváltozott. Frissítsd az oldalt."
const BLOCKED = "Őt letiltottad. Ha mégis elbírálnád, előbb oldd fel a Profilomban, a Letiltott felhasználók között."

// A kapitány döntése, ha nem elfogadás: elutasítás ("reject"), egy elutasítás visszavonása ("reopen") vagy egy elfogadás
// visszavonása ("revoke"). Az elfogadás az /api/applications/accept.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A döntéshez be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const applicationId = readUuid(body?.applicationId)
  const decision = body?.decision
  if (!applicationId || (decision !== "reject" && decision !== "reopen" && decision !== "revoke")) {
    return apiError("Érvénytelen kérés.", 400)
  }

  const { data: application, error: applicationError } = await adminClient
    .from("applications")
    .select("id, ad:ads(user_id, title, location, start_date, event_id, boat_id)")
    .eq("id", applicationId)
    .maybeSingle()
  if (applicationError) {
    console.error("Jelentkezés lekérdezési hiba döntéskor:", applicationError)
    return apiError("A jelentkezést nem sikerült betölteni.", 500)
  }
  if (!application) return apiError("A jelentkezés nem található. Lehet, hogy közben visszavonták.", 404)

  const ad = firstRow(application.ad as AdRow | AdRow[] | null)
  if (!ad || ad.user_id !== user.id) return apiError("Nincs jogosultságod ehhez a jelentkezéshez.", 403)

  const now = new Date().toISOString()

  if (decision === "revoke") {
    // A függvény egy lépésben veszi vissza az elfogadást, a megosztott elérhetőséget és az eseményre felvételt. A kapitány
    // nevében hívjuk, így az esemény lemondásnaplója tudja, hogy ezt ő tette, és nem ír neki róla levelet.
    const { error: revokeError } = await createCallerClient(request).rpc("revoke_application_contact", {
      p_application_id: applicationId,
      p_event_id: await findListingEventId(adminClient, ad),
    })
    if (revokeError?.code === "P0001") return apiError(STATUS_CHANGED, 409)
    if (revokeError?.code === "23514") return apiError(BLOCKED, 409)
    if (revokeError) {
      console.error("Elfogadás visszavonási hiba:", revokeError)
      return apiError("A döntést nem sikerült menteni.", 500)
    }

    // Az elfogadás vissza van vonva; ami innen hibázik, az nem fordítja vissza.
    const [context, stamped] = await Promise.all([
      loadApplicationEmailContext(adminClient, applicationId),
      // Ebből tudja a jelentkező csengője, hogy változott a döntés.
      adminClient.from("applications").update({ decided_at: now }).eq("id", applicationId).eq("status", "pending"),
    ])
    if (stamped.error) console.error("A visszavonás idejének mentési hibája:", stamped.error)

    // A csapatmeghívó az elfogadásra épült, ezért vele együtt megszűnik.
    const invitationCancelled = Boolean(context?.applicant.email && ad.boat_id && (await cancelTeamInvitation(adminClient, ad.boat_id, context.applicant.email)))
    let emailSent = false
    if (context) {
      const push = applicationDecisionPush(context.applicant.id, "revoked", { id: applicationId, listingTitle: context.listingTitle, boatName: context.boatName, decidedAt: now })
      after(() => sendPushes(adminClient, [push]))
      if (context.applicant.email && (await claimEmailQuota(adminClient, user.id, "application-update"))) {
        emailSent = await sendApplicationRevokedEmail({
          email: context.applicant.email,
          applicantName: context.applicant.name,
          listingTitle: context.listingTitle,
          boatName: context.boatName,
          invitationCancelled,
        })
      }
    }
    return NextResponse.json({ ok: true, emailSent, invitationCancelled })
  }

  const { data: updated, error: updateError } = await adminClient
    .from("applications")
    .update(
      decision === "reject"
        ? { status: "rejected" }
        : {
            status: "pending",
            decided_at: null,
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
  if (updateError?.code === "23514") return apiError(BLOCKED, 409)
  if (updateError) {
    console.error("Jelentkezési döntés mentési hiba:", updateError)
    return apiError("A döntést nem sikerült menteni.", 500)
  }
  if (!updated) return apiError(STATUS_CHANGED, 409)

  // A döntés már mentve van; az értesítő hibája nem fordítja vissza.
  let emailSent = false
  if (decision === "reject") {
    const context = await loadApplicationEmailContext(adminClient, applicationId)
    if (context) {
      const push = applicationDecisionPush(context.applicant.id, "rejected", { id: applicationId, listingTitle: context.listingTitle, boatName: context.boatName, decidedAt: now })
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
