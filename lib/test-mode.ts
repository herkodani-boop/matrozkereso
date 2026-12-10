// Tesztüzem: a "Teszt visszajelzés" gomb és a hozzá tartozó végpont csak ilyenkor él.
// NEXT_PUBLIC_TEST_MODE: "true" mindenhol bekapcsolja, "false" mindenhol kikapcsolja; üresen a Vercel
// Preview környezetében (test.matrozkereso.com) látszik, élesben nem.
export const isTestMode =
  process.env.NEXT_PUBLIC_TEST_MODE !== "false" &&
  (process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" || process.env.NEXT_PUBLIC_TEST_MODE === "true")
