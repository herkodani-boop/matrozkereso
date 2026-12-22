// Az ÁSZF meghirdetett módosítása (5. pont, a jelentkező elérhetősége). Az ÁSZF 13. pontja szerint a lényeges változásról
// legalább 15 nappal előre szólunk: addig az ÁSZF oldala a hatályos és az új szöveget is mutatja (app/aszf/page.tsx), a
// belépettek pedig csíkot látnak a kezdőlapjukon (components/terms-change-notice.tsx). A nap elérkeztével az oldal magától
// az új szövegre vált, a csík eltűnik; utána mindkettő kivehető.
export const TERMS_CHANGE_STARTS_AT = Date.parse("2027-01-08T00:00:00+01:00")

export const isTermsChangeInForce = (now = Date.now()) => now >= TERMS_CHANGE_STARTS_AT
