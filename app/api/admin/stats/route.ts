import { NextResponse } from "next/server"
import { requireAdminAccess } from "@/lib/admin-platform"
import { loadAdminStats } from "@/lib/admin-stats"

// Az admin oldal Statisztikák nézete.
export async function GET() {
  const { access, error, status } = await requireAdminAccess()
  if (!access) return NextResponse.json({ error }, { status })

  try {
    return NextResponse.json(await loadAdminStats(access.adminClient), { headers: { "Cache-Control": "no-store" } })
  } catch (loadError) {
    console.error("Admin statisztika lekérdezési hiba:", loadError)
    return NextResponse.json({ error: "A statisztikát most nem sikerült betölteni." }, { status: 500 })
  }
}
