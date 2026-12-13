// Az admin oldal Marketing részének adatai (app/admin/marketing-drafts.tsx, app/api/admin/marketing).

export type MarketingStatus = "vazlat" | "elvetve" | "kiteve"

export type MarketingDraftView = {
  id: number
  kind: "post" | "reel"
  body: string
  suggestedAt: string | null
  imageHint: string | null
  // hero, logo, listing:<azonosító>, vagy null (kép nélkül)
  image: string | null
  imageUrl: string | null
  link: string | null
  checkNote: string | null
  status: MarketingStatus
  fbPostUrl: string | null
  createdAt: string
  decidedAt: string | null
}

export type MarketingAction = "save" | "regenerate" | "discard" | "mark_posted" | "publish" | "generate"
