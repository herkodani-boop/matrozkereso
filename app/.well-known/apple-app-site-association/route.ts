import { appleAppSiteAssociation } from "@/lib/app-links"

// iPhone: melyik link nyíljon meg az appban (lib/app-links.ts). Átirányítás nélkül, JSON-ként kell kiszolgálni.
export const dynamic = "force-static"

export function GET() {
  return Response.json(appleAppSiteAssociation())
}
