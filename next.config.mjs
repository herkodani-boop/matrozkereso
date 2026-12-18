// Az oldalt más webhely nem ágyazhatja be, a böngésző nem találgat fájltípust, és a linkekben lévő
// egyszer használatos azonosítók (meghívó, megerősítés) nem jutnak el más oldalakhoz a Referer fejlécben.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // A hirdetés oldal (app/hirdetes/[slug]/loading.tsx) a szerver válaszáig vázat mutat, a Next pedig a nem ismert
  // böngészőknek a metaadatot (og:title, og:image) is csak a váz után, a törzsben küldi. A megosztás-előnézetet adó
  // levelező- és üzenetküldő appok (Viber, Telegram, Signal stb.) a <head>-ben keresik, ezért mindenkinek blokkolva,
  // a fejlécben kérjük (így volt a váz előtt is).
  htmlLimitedBots: /.*/,
  images: {
    unoptimized: true,
  },
  // sharp is a native addon; without this its binary isn't traced into the Vercel serverless bundle.
  serverExternalPackages: ["sharp"],
  // A hirdetések részletei régen a Szabad helyek oldalon, ablakban nyíltak meg; a régi linkek a saját oldalukra visznek.
  async redirects() {
    return [{ source: "/bongeszes", has: [{ type: "query", key: "ad", value: "(?<ad>[0-9a-f-]{36})" }], destination: "/hirdetes/:ad", permanent: false }]
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
}

export default nextConfig
