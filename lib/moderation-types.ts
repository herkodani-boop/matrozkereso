// A moderálási jelzések az admin felületen (app/admin/moderation-queue.tsx) és az API-ban (app/api/admin/moderation).
// Külön fájlban, hogy a böngészőbe ne kerüljön a szerveroldali kód.

const CATEGORY_LABELS: Record<string, string> = {
  tragar: "trágár",
  serto: "sértő",
  szexualis: "szexuális",
  csalas: "csalásgyanú",
  spam: "reklám",
  elerhetoseg: "elérhetőség a szövegben",
  eroszak: "erőszak",
  gyulolet: "gyűlöletkeltő",
  egyeb: "egyéb",
}
// A képeknél az elérhetőség (telefonszám, cím) a képen látszik, nem a szövegben.
export const categoryLabel = (category: string, onImage = false) =>
  onImage && category === "elerhetoseg" ? "elérhetőség a képen" : CATEGORY_LABELS[category] ?? category

export type ModerationFlagView = {
  id: number
  kind: string
  kindLabel: string
  title: string | null
  owner: { name: string | null; email: string | null } | null
  categories: string[]
  reason: string | null
  excerpt: string | null
  action: "none" | "held" | "image_removed"
  status: "open" | "approved" | "removed"
  createdAt: string
  decidedAt: string | null
  link: string | null
}
