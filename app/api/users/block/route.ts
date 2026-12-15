import { NextResponse, type NextRequest } from "next/server"
import { apiError, readJsonBody, readUuid, requireUser } from "@/lib/api-request"
import { blockUser, listBlocked, unblockUser } from "@/lib/user-blocks"

// Letiltás, feloldás és a saját letiltottak listája. A letiltott erről nem kap értesítést.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request, "A letiltáshoz be kell jelentkezned.")
  if (auth.response) return auth.response
  const { user, adminClient } = auth.context

  const body = await readJsonBody(request)
  const action = body?.action
  try {
    if (action === "list") return NextResponse.json({ blocked: await listBlocked(adminClient, user.id) })

    const userId = readUuid(body?.userId)
    if (!userId) return apiError("Hiányzik a felhasználó.", 400)
    if (userId === user.id) return apiError("Saját magadat nem tilthatod le.", 400)

    if (action === "block") {
      const { data: person, error } = await adminClient.from("users").select("id").eq("id", userId).maybeSingle()
      if (error) throw error
      if (!person) return apiError("Ez a felhasználó már nem található.", 404)
      await blockUser(adminClient, user.id, userId)
      return NextResponse.json({ ok: true })
    }
    if (action === "unblock") {
      await unblockUser(adminClient, user.id, userId)
      return NextResponse.json({ ok: true })
    }
    return apiError("Érvénytelen művelet.", 400)
  } catch (error) {
    console.error("Letiltási hiba:", error)
    return apiError("Most nem sikerült. Próbáld újra.", 500)
  }
}
