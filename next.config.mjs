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
