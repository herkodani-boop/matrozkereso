// Tesztüzem: a fejlécben "Teszt visszajelzés" gomb van, és bejelentkezés nélkül is lehet visszajelzést küldeni.
// A Vercel Preview környezetében (test.matrozkereso.com) alapból bekapcsol, élesben soha, a beállítástól függetlenül:
// az éles Vercel-beállításban a korábbi tesztüzemből még "true" maradhatott.
// NEXT_PUBLIC_TEST_MODE: "false" a teszten is kikapcsolja, "true" helyben (npm run dev) is bekapcsolja.
// A böngészőben a NEXT_PUBLIC_VERCEL_ENV látszik, a szerveren a VERCEL_ENV is.
const environment = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV

export const isTestMode =
  environment !== "production" &&
  process.env.NEXT_PUBLIC_TEST_MODE !== "false" &&
  (environment === "preview" || process.env.NEXT_PUBLIC_TEST_MODE === "true")
