import type { MetadataRoute } from "next"

// A telefon kezdőképernyőjére téve alkalmazásként nyílik meg, a böngésző címsora nélkül. A kitöltött ikonokat a
// telefon maga kerekíti; a lekerekített változat a logócsomagból jön.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Matrózkereső",
    short_name: "Matrózkereső",
    description: "Vitorlás csapatok szervezése és szabad helyek a hajókon.",
    lang: "hu",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/matrozkereso-logo-csomag/png/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/matrozkereso-logo-csomag/png/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
