import type { Metadata } from "next"

// A megosztási előnézet (Facebook, Messenger, WhatsApp) közös része. Ha egy lap saját openGraph-ot ad meg, a Next.js a
// közöset egészében lecseréli, ezért a lapok ebből bővítenek, például a saját címükkel (og:url, a Facebook hiányolta).

export const shareTitle = "Matrózkereső – vitorlás csapatok és szabad helyek a Balatonon"
export const siteDescription =
  "Nagyhajós vitorlázás: szervezd a csapatodat, kövesd, ki jön a következő versenyre, vagy találj szabad helyet egy hajón. Kezdőként is."

// A Meta-alkalmazás („Matrózkereső”) nyilvános azonosítója, fb:app_id-ként; a Sharing Debugger hiányolta.
export const facebookAppId = "2255900992031080"

// A ?v= a Facebook képgyorsítótára miatt: a kép cseréjekor növelni kell.
export const shareImage = { url: "/og-image.jpg?v=3", width: 1200, height: 630, alt: "Vitorlás versenyhajók a Balatonon, Tihany előtt" }

export const baseOpenGraph = {
  type: "website",
  locale: "hu_HU",
  siteName: "Matrózkereső",
  // A kép már mondja a "Találd meg a csapatod"-ot; a link címe kiegészíti, nem ismétli.
  title: shareTitle,
  description: siteDescription,
  images: [shareImage],
} satisfies NonNullable<Metadata["openGraph"]>

// A lap kanonikus címe az og:url-be is kerül: a Facebook ez alapján vonja össze ugyanannak a lapnak a megosztásait.
export function pageOpenGraph(url: string) {
  return { ...baseOpenGraph, url }
}
