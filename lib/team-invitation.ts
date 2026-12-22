import type { SupabaseClient, User } from "@supabase/supabase-js"
import { Resend } from "resend"
import { escapeHtml, getAppBaseUrl, getReplyToEmail, getSafeImageUrl } from "@/lib/email-html"
import { claimEmailQuota, EMAIL_LIMIT_MESSAGE } from "@/lib/email-quota"
import { sendPushes } from "@/lib/push"
import { teamInvitationPush } from "@/lib/push-messages"

const INVITATION_DAYS = 7
const INVITATION_HELP =
  "Ha még nincs fiókod, a gombra kattintva regisztrálhatsz. A meghívást azzal az e-mail-címmel tudod elfogadni, amelyre ez a levél érkezett. Ha változik egy esemény időpontja vagy helye, levélben is szólunk, így nem kell folyton az oldalt figyelned. Telepítened semmit nem kell: a Matrózkereső a telefonod böngészőjében is működik, a csapatod eseményeit a Csapataim oldalon találod."
// Ugyanarra a címre ennyi időn belül nem küldünk újabb meghívót (pl. dupla kattintás).
const RESEND_COOLDOWN_MS = 2 * 60_000

type InviteResult =
  | { ok: true; invitationId: string; inviteLink: string }
  | { ok: false; status: number; error: string }

function fail(error: string, status: number): InviteResult {
  return { ok: false, status, error }
}

function getSenderEmail() {
  const senderEmail = process.env.RESEND_FROM_EMAIL?.trim()
  return senderEmail && !/yourdomain\.com|localhost|127\.0\.0\.1|resend\.dev/i.test(senderEmail) ? senderEmail : null
}

// Csapatba csak meghívóval lehet kerülni: a tagok látják egymás elérhetőségét, ezért ehhez a meghívott
// beleegyezése kell. Ezt használja a sima meghívás, az elfogadott jelentkező és a korábbi tag meghívása is.
export async function inviteToTeam({
  adminClient,
  supabaseUrl,
  captain,
  boat,
  email,
  invitedName,
}: {
  adminClient: SupabaseClient
  supabaseUrl: string
  captain: User
  boat: { id: string; name: string | null; image_url: string | null }
  email: string
  invitedName: string | null
}): Promise<InviteResult> {
  const resendApiKey = process.env.RESEND_API_KEY
  const senderEmail = getSenderEmail()
  if (!resendApiKey || !senderEmail) {
    console.error("A csapatmeghívó e-mail konfigurációja hiányzik vagy érvénytelen.")
    return fail("A meghívó levelet most nem tudjuk elküldeni. Próbáld újra később.", 500)
  }

  const inviteeEmail = email.trim().toLowerCase()
  if (inviteeEmail === captain.email?.trim().toLowerCase()) {
    return fail("Saját magadat nem hívhatod meg: a hajó kapitánya vagy.", 400)
  }

  const { data: activeMember, error: memberError } = await adminClient
    .from("boat_team_members")
    .select("id")
    .eq("boat_id", boat.id)
    .eq("email", inviteeEmail)
    .eq("status", "active")
    .maybeSingle()
  if (memberError) {
    console.error("Csapattagság lekérdezési hiba meghíváskor:", memberError)
    return fail("A csapat adatait nem sikerült ellenőrizni. Próbáld újra.", 500)
  }
  if (activeMember) return fail("Ő már a csapatod tagja.", 409)

  const { data: recent, error: recentError } = await adminClient
    .from("boat_team_invitations")
    .select("id")
    .eq("boat_id", boat.id)
    .eq("invitee_email", inviteeEmail)
    .eq("status", "pending")
    .gte("created_at", new Date(Date.now() - RESEND_COOLDOWN_MS).toISOString())
    .limit(1)
  if (recentError) console.error("Korábbi meghívó lekérdezési hiba:", recentError)
  if (recent && recent.length > 0) {
    return fail("Erre a címre az imént ment ki egy meghívó. Pár perc múlva küldheted újra.", 429)
  }

  if (!(await claimEmailQuota(adminClient, captain.id, "team-invitation"))) return fail(EMAIL_LIMIT_MESSAGE, 429)

  const { data, error } = await adminClient.rpc("create_boat_team_invitation", {
    p_boat_id: boat.id,
    p_inviter_id: captain.id,
    p_invitee_email: inviteeEmail,
    p_invited_name: invitedName,
    p_expires_in_days: INVITATION_DAYS,
  })
  const invitation = data as { id?: string; token?: string } | null
  if (error || !invitation?.id || !invitation.token) {
    console.error("Csapatmeghívó létrehozási hiba:", error)
    return fail("A meghívót nem sikerült létrehozni. Próbáld újra.", 500)
  }

  const { data: profile } = await adminClient.from("users").select("full_name").eq("id", captain.id).maybeSingle()
  const captainName = String(profile?.full_name || captain.user_metadata?.full_name || "").trim() || "A hajó kapitánya"
  const inviteLink = `${getAppBaseUrl()}/accept-team-invite?token=${invitation.token}`
  const sendError = await sendInvitationEmail({
    resendApiKey,
    senderEmail,
    supabaseUrl,
    to: inviteeEmail,
    captainName,
    boatName: boat.name?.trim() || "Hajó",
    boatImageUrl: boat.image_url,
    inviteLink,
  })

  if (sendError) {
    console.error("Csapatmeghívó e-mail küldési hiba:", sendError)
    // Levél nélkül a meghívott nem tudna róla, ezért a meghívó se maradjon függőben.
    const { error: cancelError } = await adminClient
      .from("boat_team_invitations")
      .update({ status: "cancelled" })
      .eq("id", invitation.id)
      .eq("status", "pending")
    if (cancelError) console.error("Sikertelen küldés utáni meghívó-visszavonási hiba:", cancelError)
    return fail("A meghívó levél elküldése nem sikerült. Próbáld újra.", 502)
  }

  // Ha már van fiókja, és a telefonos appban be van lépve, ott is szólunk.
  const { data: invitee, error: inviteeError } = await adminClient.from("users").select("id").eq("email", inviteeEmail).maybeSingle()
  if (inviteeError) console.error("A meghívott fiókjának lekérdezési hibája:", inviteeError)
  if (invitee?.id) {
    await sendPushes(adminClient, [teamInvitationPush(String(invitee.id), {
      id: String(invitation.id),
      captainName,
      boatName: boat.name?.trim() || "Hajó",
      path: `/accept-team-invite?token=${encodeURIComponent(invitation.token)}`,
    })])
  }

  return { ok: true, invitationId: String(invitation.id), inviteLink }
}

// A még el nem fogadott meghívó visszavonása. Aki közben már csatlakozott, tag marad. Igaz, ha volt mit visszavonni.
export async function cancelTeamInvitation(adminClient: SupabaseClient, boatId: string, email: string): Promise<boolean> {
  const inviteeEmail = email.trim().toLowerCase()
  const { data, error } = await adminClient
    .from("boat_team_invitations")
    .update({ status: "cancelled" })
    .eq("boat_id", boatId)
    .eq("invitee_email", inviteeEmail)
    .eq("status", "pending")
    .select("id")
  if (error) {
    console.error("Csapatmeghívó visszavonási hiba:", error)
    return false
  }
  if ((data ?? []).length === 0) return false
  const { error: memberError } = await adminClient
    .from("boat_team_members")
    .update({ status: "removed" })
    .eq("boat_id", boatId)
    .eq("email", inviteeEmail)
    .eq("status", "invited")
  if (memberError) console.error("A meghívott sorának lezárási hibája:", memberError)
  return true
}

// A hajókép a tárolóban WebP, amit sok levelező nem jelenít meg, ezért küldés előtt JPEG-re alakítjuk.
async function createEmailBoatImage(imageUrl: string | null, supabaseUrl: string) {
  if (!imageUrl) return null
  try {
    const source = new URL(imageUrl)
    const maxSourceBytes = 12 * 1024 * 1024
    if (source.origin !== new URL(supabaseUrl).origin || !source.pathname.includes("/storage/v1/object/public/boats/")) {
      return null
    }

    const response = await fetch(source, { signal: AbortSignal.timeout(6000) })
    if (!response.ok || Number(response.headers.get("content-length") ?? 0) > maxSourceBytes) return null

    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length === 0 || bytes.length > maxSourceBytes) return null

    // Dinamikus import: ha a natív sharp nem tölthető be, az itt elkapható hiba, nem az egész végpont leállása.
    const { default: sharp } = await import("sharp")
    return await sharp(bytes)
      .rotate()
      .resize({ width: 1200, height: 360, fit: "cover", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer()
  } catch (error) {
    console.warn("Hajókép e-mailhez alakítása nem sikerült:", error)
    return null
  }
}

async function sendInvitationEmail({
  resendApiKey,
  senderEmail,
  supabaseUrl,
  to,
  captainName,
  boatName,
  boatImageUrl,
  inviteLink,
}: {
  resendApiKey: string
  senderEmail: string
  supabaseUrl: string
  to: string
  captainName: string
  boatName: string
  boatImageUrl: string | null
  inviteLink: string
}): Promise<unknown> {
  const senderName = process.env.RESEND_FROM_NAME?.trim() || "Matrózkereső"
  const logoImageUrl = "https://www.matrozkereso.com/matrozkereso-logo-csomag/png/matrozkereso-logo-512.png"
  const boatImage = await createEmailBoatImage(getSafeImageUrl(boatImageUrl), supabaseUrl)
  const safeCaptainName = escapeHtml(captainName)
  const safeBoatName = escapeHtml(boatName)
  const safeInviteLink = escapeHtml(inviteLink)
  const boatImageMarkup = boatImage
    ? `<img src="cid:boat-image" alt="${safeBoatName}" width="600" height="180" style="display: block; width: 100%; height: 180px; object-fit: cover; border: 0; border-radius: 12px 12px 0 0;" />`
    : ""

  try {
    const { error } = await new Resend(resendApiKey).emails.send({
      from: `${senderName} <${senderEmail}>`,
      to: [to],
      replyTo: getReplyToEmail(),
      subject: `${captainName} meghívott a(z) ${boatName} csapatába`,
      headers: { "List-Unsubscribe": `<mailto:${getReplyToEmail()}?subject=Leiratkozas>` },
      attachments: boatImage
        ? [{ filename: "hajo.jpg", content: boatImage, contentType: "image/jpeg", contentId: "boat-image" }]
        : undefined,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.7; color: #111827; max-width: 600px; margin: 0 auto; padding: 24px;">
          <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px;">
            <img src="${logoImageUrl}" alt="Matrózkereső" width="48" height="48" style="display: block; width: 48px; height: 48px; margin: 0 0 18px; border-radius: 10px;" />
            <h1 style="margin: 0 0 18px; font-size: 24px; line-height: 1.3;">Meghívó a csapatba</h1>
            <p style="margin: 0;"><strong>${safeCaptainName}</strong> meghívott a(z) <strong>${safeBoatName}</strong> csapatába.</p>
            <div style="margin: 18px 0 0; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc;">
              ${boatImageMarkup}
              <div style="padding: 14px 18px; font-size: 18px; font-weight: 700;">${safeBoatName}</div>
            </div>
            <p style="margin: 18px 0 0;">Csapattagként látod a hajó eseményeit, és jelezheted, hogy jössz-e. A csapattagok látják egymás nevét, telefonszámát és e-mail-címét.</p>
            <p style="margin: 12px 0 0;">${INVITATION_HELP}</p>
            <p style="margin: 22px 0 0;"><a href="${safeInviteLink}" style="display: inline-block; padding: 10px 16px; border-radius: 6px; background: #0e3f57; color: #ffffff; font-weight: 700; text-decoration: none;">Elfogadom a meghívást</a></p>
            <p style="margin: 18px 0 0; font-size: 13px; color: #64748b;">A meghívó ${INVITATION_DAYS} napig érvényes. Ha nem ismered a feladót, hagyd figyelmen kívül ezt a levelet.</p>
            <p style="margin: 12px 0 0; font-size: 13px; color: #64748b; word-break: break-all;">Ha a gomb nem működik, másold a böngésződbe ezt a címet:<br /><a href="${safeInviteLink}" style="color: #0e3f57;">${safeInviteLink}</a></p>
          </div>
        </div>
      `,
      text: [
        "Meghívó a csapatba",
        `${captainName} meghívott a(z) ${boatName} csapatába a Matrózkeresőn.`,
        "Csapattagként látod a hajó eseményeit, és jelezheted, hogy jössz-e. A csapattagok látják egymás nevét, telefonszámát és e-mail-címét.",
        INVITATION_HELP,
        `A meghívó elfogadása: ${inviteLink}`,
        `A meghívó ${INVITATION_DAYS} napig érvényes. Ha nem ismered a feladót, hagyd figyelmen kívül ezt a levelet.`,
      ].join("\n\n"),
    })
    return error
  } catch (error) {
    return error
  }
}
