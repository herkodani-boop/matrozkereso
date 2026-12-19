import type { CapacitorConfig } from "@capacitor/cli"

// A Matrózkereső telefonos alkalmazása: a weboldalt nyitja meg saját ablakban, böngészősáv nélkül. Minden új funkció
// a webbel együtt érkezik; bolti frissítés csak a telefonos részek (ikon, jogosultságok, natív kód) változásakor kell.
//
// MATROZ_ENV=test: a tesztépítés a test.matrozkereso.com oldalt nyitja. Androidon ezt a `teszt` változat kapja, iPhone-on
// a `node scripts/sync.mjs ios teszt` (a scripts/sync.mjs a hálózat nélküli lap címét is átírja).
const isTest = process.env.MATROZ_ENV === "test"
const host = isTest ? "test.matrozkereso.com" : "www.matrozkereso.com"

const config: CapacitorConfig = {
  appId: "com.matrozkereso.app",
  appName: "Matrózkereső",
  // Csak a hálózat nélküli képernyő és egy üres kezdőlap van itt; az oldal a szerverről jön.
  webDir: "www",
  server: {
    url: `https://${host}`,
    // Ha az oldal nem töltődik be (nincs net, a szerver nem válaszol), ez a helyi lap jelenik meg.
    errorPath: "offline.html",
    // A csupasz domain a www-re irányít át; ne nyíljon emiatt külső böngésző. Minden más cím (Facebook, Google
    // Térkép, e-mail, telefon) a telefon böngészőjében vagy saját alkalmazásában nyílik meg.
    allowNavigation: ["matrozkereso.com"],
  },
  // A weboldal ebből ismeri fel, hogy az alkalmazásban fut (lib/native-app.ts).
  android: {
    appendUserAgent: `MatrozkeresoApp/android${isTest ? " MatrozkeresoTest" : ""}`,
  },
  ios: {
    appendUserAgent: `MatrozkeresoApp/ios${isTest ? " MatrozkeresoTest" : ""}`,
    // A webnézet a teljes képernyőt kitölti; a szélek (notch, alsó sáv) helyét az oldal hagyja ki (viewport-fit=cover).
    contentInset: "never",
    // A hosszú nyomásra felugró linkelőnézet nem kell.
    allowsLinkPreview: false,
  },
  plugins: {
    SplashScreen: {
      // A nyitókép addig marad, amíg az oldal betölt (a weboldal rejti el, lásd components/native-app-bridge.tsx).
      // Ha ez nem történik meg (például nincs net), legfeljebb ennyi ideig marad.
      launchAutoHide: true,
      launchShowDuration: 5000,
      launchFadeOutDuration: 200,
      showSpinner: false,
    },
    FirebaseMessaging: {
      // iPhone-on a nyitott appban is a rendszer mutatja az értesítést (Androidon a lap, components/push-bridge.tsx).
      presentationOptions: ["alert", "sound"],
    },
    SystemBars: {
      // Androidon a webnézet a teljes képernyőt kitölti, az oldal az env(safe-area-inset-*) értékekkel hagy helyet.
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
    },
  },
}

export default config
