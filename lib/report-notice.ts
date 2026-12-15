import type { SupabaseClient } from "@supabase/supabase-js"
import { escapeHtml, getAppBaseUrl } from "@/lib/email-html"
import { getOperatorEmail } from "@/lib/error-log"
import { listingPath } from "@/lib/listing"
import { ADMIN_REPORTS_PATH, reportTypeLabel } from "@/lib/listing-report"
import { ATTENTION, button, card, INK, MUTED, paragraph, shell, type Letter } from "@/lib/mail-layout"
import { userReportContextLabel, userReportReasonLabel } from "@/lib/user-report"
import { sendMails } from "@/lib/mailer"

// Levél az üzemeltetőnek egy új bejelentésről, hogy 24 órán belül elbírálhassa. Ha egy nap sok bejelentés jön,
// a többiről már nem írunk külön: az esti jelentés úgyis felsorolja az elbírálatlanokat.

export const DAILY_REPORT_NOTICES = 10

export type ReportNotice = {
  listing: { id: string; title: string; boatName: string }
  reason: string
  details: string | null
  reporterName: string
  // Ennyi bejelentés vár elbírálásra, ezzel együtt.
  pending: number
}

export function renderReportNotice({ listing, reason, details, reporterName, pending }: ReportNotice): Letter {
  const baseUrl = getAppBaseUrl()
  const listingUrl = `${baseUrl}${listingPath(listing)}`
  const adminUrl = `${baseUrl}${ADMIN_REPORTS_PATH}`
  const reasonText = reportTypeLabel(reason)
  const intro = `${reporterName} bejelentett egy hirdetést.`
  const others = pending > 1 ? `Összesen ${pending} bejelentés vár elbírálásra.` : "Az elbírálás az admin oldalon, a Bejelentések között van."
  const label = `<p style="margin:0 0 4px;font-size:13px;line-height:18px;font-weight:700;color:${ATTENTION}">${escapeHtml(reasonText)}</p>`
  const title = `<p style="margin:0 0 4px;font-size:18px;line-height:24px;font-weight:700;color:${INK}">${escapeHtml(listing.title)}</p>`
  const quote = details ? paragraph(escapeHtml(details), `margin-top:12px;padding:10px 12px;border-left:3px solid #b4c3cd;background:#f8fafc;white-space:pre-line`) : ""

  return {
    subject: `Új bejelentés: ${listing.title}`,
    html: shell({
      preheader: `${intro} ${reasonText}.`,
      cards: [
        card(
          paragraph(escapeHtml(intro), `margin-bottom:12px;font-size:16px;font-weight:700;color:${INK}`) +
            label +
            title +
            paragraph(escapeHtml(listing.boatName), `color:${MUTED}`) +
            quote +
            `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;table-layout:fixed"><tr><td width="50%" style="padding-right:4px">${button(adminUrl, "Elbírálom", true)}</td><td width="50%" style="padding-left:4px">${button(listingUrl, "Hirdetés", false)}</td></tr></table>`,
        ),
      ],
      footer: escapeHtml(others),
    }),
    text: [intro, `${reasonText}: ${listing.title} (${listing.boatName})`, details ?? "", `Elbírálom: ${adminUrl}`, `Hirdetés: ${listingUrl}`, others].filter(Boolean).join("\n\n"),
  }
}

// Visszaadja, hogy elment-e a levél; hibát nem dob.
export async function notifyOperatorOfReport(adminClient: SupabaseClient, reportId: string): Promise<boolean> {
  try {
    const since = new Date(Date.now() - 86_400_000).toISOString()
    const [reportResult, recentResult, pendingResult] = await Promise.all([
      adminClient.from("ad_reports").select("id, ad_id, user_id, report_type, extra_text").eq("id", reportId).maybeSingle(),
      adminClient.from("ad_reports").select("id", { count: "exact", head: true }).gte("created_at", since),
      adminClient.from("ad_reports").select("id", { count: "exact", head: true }).eq("evaluation_status", "pending").eq("is_deleted", false),
    ])
    const error = reportResult.error ?? recentResult.error ?? pendingResult.error
    if (error) throw error
    const report = reportResult.data
    if (!report || (recentResult.count ?? 0) > DAILY_REPORT_NOTICES) return false

    const [adResult, reporterResult] = await Promise.all([
      adminClient.from("ads").select("id, title, boat:boats(name)").eq("id", report.ad_id).maybeSingle(),
      adminClient.from("users").select("full_name").eq("id", report.user_id).maybeSingle(),
    ])
    if (adResult.error ?? reporterResult.error) throw adResult.error ?? reporterResult.error
    const ad = adResult.data as { id: string; title: string | null; boat: { name: string | null } | { name: string | null }[] | null } | null
    if (!ad) return false
    const boat = Array.isArray(ad.boat) ? ad.boat[0] : ad.boat

    const [sent] = await sendMails([{
      to: getOperatorEmail(),
      ...renderReportNotice({
        listing: { id: String(ad.id), title: ad.title?.trim() || "Hirdetés", boatName: boat?.name?.trim() || "Hajó" },
        reason: String(report.report_type),
        details: typeof report.extra_text === "string" && report.extra_text.trim() ? report.extra_text.trim() : null,
        reporterName: (reporterResult.data?.full_name as string | null)?.trim() || "Egy felhasználó",
        pending: pendingResult.count ?? 1,
      }),
    }])
    return sent
  } catch (error) {
    console.error("A bejelentésről szóló levél nem ment el:", error)
    return false
  }
}

// ----- Felhasználó bejelentése -----

export type UserReportNotice = {
  reportedName: string
  reason: string
  context: string
  details: string | null
  reporterName: string
  blocked: boolean
  pending: number
}

export function renderUserReportNotice({ reportedName, reason, context, details, reporterName, blocked, pending }: UserReportNotice): Letter {
  const adminUrl = `${getAppBaseUrl()}${ADMIN_REPORTS_PATH}`
  const reasonText = userReportReasonLabel(reason)
  const contextText = userReportContextLabel(context)
  const intro = `${reporterName} bejelentett egy felhasználót.`
  const blockText = blocked ? `${reporterName} le is tiltotta.` : ""
  const others = pending > 1 ? `Összesen ${pending} felhasználó-bejelentés vár elbírálásra.` : "Az elbírálás az admin oldalon, a Bejelentések között van."
  const label = `<p style="margin:0 0 4px;font-size:13px;line-height:18px;font-weight:700;color:${ATTENTION}">${escapeHtml(reasonText)}</p>`
  const name = `<p style="margin:0 0 4px;font-size:18px;line-height:24px;font-weight:700;color:${INK}">${escapeHtml(reportedName)}</p>`
  const quote = details ? paragraph(escapeHtml(details), `margin-top:12px;padding:10px 12px;border-left:3px solid #b4c3cd;background:#f8fafc;white-space:pre-line`) : ""

  return {
    subject: `Új felhasználó-bejelentés: ${reportedName}`,
    html: shell({
      preheader: `${intro} ${reasonText}.`,
      cards: [
        card(
          paragraph(escapeHtml(intro), `margin-bottom:12px;font-size:16px;font-weight:700;color:${INK}`) +
            label +
            name +
            paragraph(escapeHtml([contextText, blockText].filter(Boolean).join(" · ")), `color:${MUTED}`) +
            quote +
            `<div style="margin-top:16px">${button(adminUrl, "Elbírálom", true)}</div>`,
        ),
      ],
      footer: escapeHtml(others),
    }),
    text: [intro, `${reasonText}: ${reportedName}`, [contextText, blockText].filter(Boolean).join(" · "), details ?? "", `Elbírálom: ${adminUrl}`, others].filter(Boolean).join("\n\n"),
  }
}

// Visszaadja, hogy elment-e a levél; hibát nem dob. A napi korlát a hirdetés-bejelentésekével közös szám.
export async function notifyOperatorOfUserReport(adminClient: SupabaseClient, reportId: string): Promise<boolean> {
  try {
    const since = new Date(Date.now() - 86_400_000).toISOString()
    const [reportResult, recentResult, pendingResult] = await Promise.all([
      adminClient.from("user_reports").select("id, reporter_id, reported_id, reason, context, details").eq("id", reportId).maybeSingle(),
      adminClient.from("user_reports").select("id", { count: "exact", head: true }).gte("created_at", since),
      adminClient.from("user_reports").select("id", { count: "exact", head: true }).eq("evaluation_status", "pending"),
    ])
    const error = reportResult.error ?? recentResult.error ?? pendingResult.error
    if (error) throw error
    const report = reportResult.data
    if (!report || (recentResult.count ?? 0) > DAILY_REPORT_NOTICES) return false

    const [peopleResult, blockResult] = await Promise.all([
      adminClient.from("users").select("id, full_name").in("id", [report.reporter_id, report.reported_id]),
      adminClient.from("user_blocks").select("blocker_id").eq("blocker_id", report.reporter_id).eq("blocked_id", report.reported_id).maybeSingle(),
    ])
    if (peopleResult.error) throw peopleResult.error
    const names = new Map(((peopleResult.data ?? []) as { id: string; full_name: string | null }[]).map((row) => [row.id, row.full_name?.trim() || null]))

    const [sent] = await sendMails([{
      to: getOperatorEmail(),
      ...renderUserReportNotice({
        reportedName: names.get(String(report.reported_id)) || "Névtelen felhasználó",
        reason: String(report.reason),
        context: String(report.context),
        details: typeof report.details === "string" && report.details.trim() ? report.details.trim() : null,
        reporterName: names.get(String(report.reporter_id)) || "Egy felhasználó",
        blocked: Boolean(blockResult.data),
        pending: pendingResult.count ?? 1,
      }),
    }])
    return sent
  } catch (error) {
    console.error("A felhasználó-bejelentésről szóló levél nem ment el:", error)
    return false
  }
}
