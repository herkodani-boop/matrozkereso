// A telefonos alkalmazás linkjei (Universal Links iPhone-on, App Links Androidon): a matrozkereso.com ezen címei a
// telepített appban nyílnak meg, nem a böngészőben (megerősítő és jelszó-visszaállító levél, meghívó, hirdetés,
// a levelek többi linkje). Az /api/ és a fájlok (képek, sitemap) a böngészőben maradnak.
//
// Ugyanez a lista van a mobile/android/app/src/main/AndroidManifest.xml intent-filterében; ha itt változik, ott is.
// Az ellenőrző fájlok: /.well-known/apple-app-site-association és /.well-known/assetlinks.json (app/.well-known).
export const APP_LINK_PATHS = [
  "/auth/*",
  "/reset-password",
  "/csatlakozas/*",
  "/accept-team-invite",
  "/hirdetes/*",
  "/jelentkezes/*",
  "/valasz/*",
  "/levelek/*",
  "/csapataim",
  "/csapataim/*",
  "/kapitany-dashboard",
  "/kapitany-dashboard/*",
  "/bongeszes",
  "/profil",
  "/profil/*",
  "/vitorlazasaim",
  "/vitorlazasaim/*",
] as const

const APPLE_TEAM_ID = "M2R23KAMZ2"
// Az éles (www.matrozkereso.com) és a teszt (test.matrozkereso.com) app. Hogy melyik domaint kezeli, azt az app
// saját jogosultsága dönti el (mobile/ios/App/App/App.entitlements), ezért mindkét domainen ugyanez a fájl áll.
export const IOS_APP_IDS = [`${APPLE_TEAM_ID}.com.matrozkereso.app`, `${APPLE_TEAM_ID}.com.matrozkereso.app.teszt`]

// Az androidos aláírások SHA-256 ujjlenyomata: a fejlesztői gép debug kulcsa (emulátoros építések) és a Play
// feltöltési kulcsa (mobile/scripts/android-release.ps1). A Play Áruházból telepített appot a Google saját kulcsa
// írja alá: az első feltöltés után az is ide kerül (Play Console › Az alkalmazás integritása).
const ANDROID_FINGERPRINTS = [
  "F7:E7:FA:B6:97:A8:77:84:9C:D0:FB:B6:BE:D6:2D:CD:F1:1B:83:6B:E4:23:39:FB:85:B8:88:07:9E:8C:29:A9",
  "B0:18:C0:32:F1:23:10:B4:51:45:F7:21:04:DB:C1:6A:C4:AB:36:56:EC:A1:D7:E5:FA:AF:D8:8F:12:39:4A:82",
]
export const ANDROID_PACKAGES = ["com.matrozkereso.app", "com.matrozkereso.app.teszt"]

export function appleAppSiteAssociation() {
  return {
    applinks: {
      details: [{ appIDs: IOS_APP_IDS, components: APP_LINK_PATHS.map((path) => ({ "/": path })) }],
    },
    // A jelszókezelő az appban is felajánlja a matrozkereso.com-hoz mentett jelszót.
    webcredentials: { apps: IOS_APP_IDS },
  }
}

export function androidAssetLinks() {
  return ANDROID_PACKAGES.map((packageName) => ({
    relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
    target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: ANDROID_FINGERPRINTS },
  }))
}
