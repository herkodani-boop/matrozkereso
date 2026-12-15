import { NextResponse, type NextRequest } from "next/server"
import { banUserAccount, requireAdminAccess } from "@/lib/admin-platform"
import { readJsonBody, readUuid } from "@/lib/api-request"
import { userReportContextLabel, userReportReasonLabel, type UserReportView } from "@/lib/user-report"

export const dynamic = "force-dynamic"

const DAY_MS = 86_400_000

type ReportRow = { id: string; reporter_id: string; reported_id: string; reason: string; context: string; ad_id: string | null; details: string | null; evaluation_status: UserReportView["status"]; created_at: string; reviewed_at: string | null }
type PersonRow = { id: string; full_name: string | null; email: string | null; is_deleted: boolean | null; is_banned: boolean | null }

// Az admin oldal Bejelentések részének felhasználó-bejelentései: az elbírálásra várók, és az elmúlt 30 nap döntései.
export async function GET() {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient } = access

  const since = new Date(Date.now() - 30 * DAY_MS).toISOString()
  const { data, error: loadError } = await adminClient
    .from("user_reports")
    .select("id, reporter_id, reported_id, reason, context, ad_id, details, evaluation_status, created_at, reviewed_at")
    .or(`evaluation_status.eq.pending,reviewed_at.gte.${since}`)
    .order("created_at", { ascending: false })
    .limit(200)
  if (loadError) {
    console.error("Felhasználó-bejelentések lekérdezési hiba:", loadError)
    return NextResponse.json({ error: "A felhasználó-bejelentéseket most nem sikerült betölteni." }, { status: 500 })
  }
  const reports = (data ?? []) as ReportRow[]
  const peopleIds = [...new Set(reports.flatMap((report) => [report.reporter_id, report.reported_id]))]
  const reportedIds = [...new Set(reports.map((report) => report.reported_id))]
  const adIds = [...new Set(reports.flatMap((report) => (report.ad_id ? [report.ad_id] : [])))]
  const [people, counts, ads, blocks] = await Promise.all([
    peopleIds.length ? adminClient.from("users").select("id, full_name, email, is_deleted, is_banned").in("id", peopleIds) : { data: [], error: null },
    reportedIds.length ? adminClient.from("user_reports").select("reported_id").in("reported_id", reportedIds) : { data: [], error: null },
    adIds.length ? adminClient.from("ads").select("id, title").in("id", adIds) : { data: [], error: null },
    peopleIds.length ? adminClient.from("user_blocks").select("blocker_id, blocked_id").in("blocker_id", peopleIds) : { data: [], error: null },
  ])
  const failure = people.error ?? counts.error ?? ads.error ?? blocks.error
  if (failure) {
    console.error("Felhasználó-bejelentések kiegészítő lekérdezési hiba:", failure)
    return NextResponse.json({ error: "A felhasználó-bejelentéseket most nem sikerült betölteni." }, { status: 500 })
  }
  const byId = new Map(((people.data ?? []) as PersonRow[]).map((person) => [person.id, person]))
  const reportCount = new Map<string, number>()
  for (const row of (counts.data ?? []) as { reported_id: string }[]) reportCount.set(row.reported_id, (reportCount.get(row.reported_id) ?? 0) + 1)
  const titles = new Map(((ads.data ?? []) as { id: string; title: string | null }[]).map((ad) => [ad.id, ad.title?.trim() || "Hirdetés"]))
  const blockPairs = new Set(((blocks.data ?? []) as { blocker_id: string; blocked_id: string }[]).map((block) => `${block.blocker_id}:${block.blocked_id}`))

  const person = (id: string) => byId.get(id)
  const views: UserReportView[] = reports.map((report) => {
    const reporter = person(report.reporter_id)
    const reported = person(report.reported_id)
    return {
      id: report.id,
      reason: report.reason,
      reasonLabel: userReportReasonLabel(report.reason),
      contextLabel: userReportContextLabel(report.context),
      details: report.details,
      status: report.evaluation_status,
      createdAt: report.created_at,
      reviewedAt: report.reviewed_at,
      reporter: { id: report.reporter_id, name: reporter?.full_name?.trim() || "Névtelen felhasználó", email: reporter?.email ?? null },
      reported: {
        id: report.reported_id,
        name: reported?.full_name?.trim() || "Névtelen felhasználó",
        email: reported?.email ?? null,
        banned: Boolean(reported?.is_deleted || reported?.is_banned),
        reportCount: reportCount.get(report.reported_id) ?? 1,
      },
      listing: report.ad_id ? { id: report.ad_id, title: titles.get(report.ad_id) ?? "Törölt hirdetés" } : null,
      blockedByReporter: blockPairs.has(`${report.reporter_id}:${report.reported_id}`),
    }
  })
  return NextResponse.json({ reports: views })
}

// Döntés: érvényes vagy érvénytelen. Érvényesnél ban: true letiltja a fiókot (a meglévő admin tiltással), és a
// fiókra váró többi bejelentést is érvényesnek zárja.
export async function POST(request: NextRequest) {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })
  const { adminClient, userId: adminId } = access

  const body = await readJsonBody(request)
  const id = readUuid(body?.id)
  const decision = body?.decision
  const ban = body?.ban === true
  if (!id || (decision !== "valid" && decision !== "invalid")) return NextResponse.json({ error: "Érvénytelen döntés." }, { status: 400 })
  if (ban && decision !== "valid") return NextResponse.json({ error: "Letiltani csak érvényes bejelentésnél lehet." }, { status: 400 })

  const { data: report, error: loadError } = await adminClient.from("user_reports").select("id, reported_id, evaluation_status").eq("id", id).maybeSingle()
  if (loadError) {
    console.error("Felhasználó-bejelentés lekérdezési hiba:", loadError)
    return NextResponse.json({ error: "A bejelentést most nem sikerült betölteni." }, { status: 500 })
  }
  if (!report) return NextResponse.json({ error: "A bejelentés nem található." }, { status: 404 })
  const reportedId = String(report.reported_id)

  if (ban) {
    if (reportedId === adminId) return NextResponse.json({ error: "A saját fiókodat nem tilthatod le." }, { status: 400 })
    const { data: profile, error: profileError } = await adminClient.from("users").select("is_deleted").eq("id", reportedId).maybeSingle()
    if (profileError) {
      console.error("Felhasználó-bejelentés: profil lekérdezési hiba:", profileError)
      return NextResponse.json({ error: "A felhasználót most nem sikerült betölteni." }, { status: 500 })
    }
    if (profile && !profile.is_deleted) {
      const failure = await banUserAccount(adminClient, reportedId)
      if (failure) return NextResponse.json({ error: failure.message }, { status: failure.status })
    }
  }

  const reviewedAt = new Date().toISOString()
  const update = adminClient.from("user_reports").update({ evaluation_status: decision, reviewed_at: reviewedAt })
  const { error: saveError } = ban
    ? await update.eq("reported_id", reportedId).or(`id.eq.${id},evaluation_status.eq.pending`)
    : await update.eq("id", id)
  if (saveError) {
    console.error("Felhasználó-bejelentés döntés mentési hiba:", saveError)
    return NextResponse.json({ error: "A döntést nem sikerült menteni." }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
