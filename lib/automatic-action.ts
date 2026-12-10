// A levélből nyíló oldal elvégezheti-e magától, amit a megnyomott gomb ígért. Egyes levélszűrők valódi böngészővel
// nyitják meg a linkeket; ezek nem felhasználók, ezért náluk a gombot az oldalon is meg kellene nyomni.
export function canActAutomatically() {
  return !navigator.webdriver && !/HeadlessChrome|bot\b|crawler|spider|preview/i.test(navigator.userAgent)
}
