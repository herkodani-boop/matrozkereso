import { NextResponse, type NextRequest } from "next/server"
import { createAdminClient } from "@/lib/api-request"
import { loadListing } from "@/lib/listing-data"
import { renderShareImage } from "@/lib/listing-image"
import { shareImagePath } from "@/lib/listing-share"

export const maxDuration = 30

// A hirdetés megosztási képe. A cím a tartalom lenyomatát is tartalmazza (?v=), ezért a kész kép sokáig tárolható. Csak a
// pontos címén rajzoljuk meg, minden más változat arra irányít: így a cím variálásával nem lehet a szervert terhelni.
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const redirect = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.nextUrl), 307)
    // Szerkesztés után a kapitány rögtön az új képet lássa.
    response.headers.set("Cache-Control", "no-store")
    return response
  }

  const adminClient = createAdminClient()
  const listing = adminClient ? await loadListing(adminClient, (await params).slug) : null
  if (!listing || (listing.state !== "open" && listing.state !== "full")) return redirect("/og-image.jpg?v=3")
  const path = shareImagePath(listing)
  if (request.nextUrl.pathname + request.nextUrl.search !== path) return redirect(path)

  return new NextResponse(new Uint8Array(await renderShareImage(listing)), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=31536000" },
  })
}
