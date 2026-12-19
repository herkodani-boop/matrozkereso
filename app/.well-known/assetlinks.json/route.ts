import { androidAssetLinks } from "@/lib/app-links"

// Android: az app ezzel igazolja, hogy a matrozkereso.com linkjeit kezelheti (lib/app-links.ts).
export const dynamic = "force-static"

export function GET() {
  return Response.json(androidAssetLinks())
}
