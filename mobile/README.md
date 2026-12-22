# Matrózkereső – telefonos alkalmazás

Capacitor-alkalmazás, amely a weboldalt nyitja meg saját ablakban (`server.url` a [capacitor.config.ts](capacitor.config.ts)-ben). A legtöbb változás a webbel együtt érkezik; új bolti változat csak a telefonos részek (ikon, natív kód, jogosultságok, beállítások) változásakor kell. A menetrend: [elesites.md](../elesites.md), 4.8.

## Változatok

| | Oldal | Android | Név |
|---|---|---|---|
| éles | www.matrozkereso.com | `eles` változat, `com.matrozkereso.app` | Matrózkereső |
| teszt | test.matrozkereso.com | `teszt` változat, `com.matrozkereso.app.teszt` | Matrózkereső Teszt |

iPhone-on egy építés egy változat: `node scripts/sync.mjs ios teszt` a tesztet, `node scripts/sync.mjs ios` az élest készíti elő.

## Mi hol van

- **A weboldal felismeri az appot**: a böngészőazonosító végén `MatrozkeresoApp/android` vagy `MatrozkeresoApp/ios` áll. A [lib/native-app.ts](../lib/native-app.ts) a `<html>`-re `data-native-app` attribútumot tesz, a `data-hide-in-app` jelű elemek ott nem látszanak (a Súgó „Telefonra tehető” kérdése, egyelőre a Google-belépés).
- **A telefon szélei**: a lap `viewport-fit=cover`-rel jön a szerverről ([app/layout.tsx](../app/layout.tsx); a szkripttel utólag beírtat az iPhone webnézete nem vette át), a fejléc a felső sáv alá nyúlik, a lapok és értesítések az alsó sáv fölött maradnak (`env(safe-area-inset-*)`, ahol nincs ilyen sáv, 0). iPhone-on az ablak UIKit-tel készül (SceneDelegate.swift), nem a sablon SwiftUI-jával.
- **Alsó menüsor**: telefonon (640 px alatt) a fő menü az alsó sávban van (lebegő, üveghatású kapszula, [components/mobile-tab-bar.tsx](../components/mobile-tab-bar.tsx)), a home-csík fölött. Az alsó elemek (lap alja, toastok, rögzített gombsávok) helyét a `--bottom-inset` CSS-változó adja ([app/globals.css](../app/globals.css)); a felugró lapok és ablakok a sávot eltakarják.
- **A fejléc színe**: a rendszersávok ikonjai a készülék világos vagy sötét módját követik (SystemBars), mögöttük az oldal fejléce látszik.
- **Android vissza gomb**: [components/native-app-bridge.tsx](../components/native-app-bridge.tsx): előbb a nyitott ablakot zárja be, aztán visszalép, a kezdő oldalon a háttérbe teszi az appot.
- **Lehúzásos frissítés**: iPhone-on `UIRefreshControl` ([AppViewController.swift](ios/App/App/AppViewController.swift)), Androidon `SwipeRefreshLayout` ([MainActivity.java](android/app/src/main/java/com/matrozkereso/app/MainActivity.java)); lehúzáskor az oldal az `app:refresh` eseményt kapja, a `PullRefresh.done` bővítményhíváson át szól vissza (legfeljebb 8 mp után a pörgettyű magától áll le). Az oldal oldalán az `AppRefreshBoundary` ([native-app-bridge.tsx](../components/native-app-bridge.tsx)) újratölti a szerveroldali adatokat és újraindítja a lap tartalmát; nyitott ablaknál nem frissít.
- **Belépés az appban** ([lib/native-auth.ts](../lib/native-auth.ts)): a Google a webnézetben tiltja a belépést, ezért a telefon saját ablaka kéri el az azonosítót (ID token), és a Supabase `signInWithIdToken`-nel léptet be; utána az `/auth/callback` oldal folytat, mint a webes belépésnél. Natív rész: `NativeAuth` bővítmény ([NativeAuthPlugin.java](android/app/src/main/java/com/matrozkereso/app/NativeAuthPlugin.java): Credential Manager; [NativeAuthPlugin.swift](ios/App/App/NativeAuthPlugin.swift): Google a rendszer belépő ablakában PKCE-vel, és Sign in with Apple). Androidon csak Google, iPhone-on Apple és Google. Melyik gomb látszik: `APP_SOCIAL_PROVIDERS` ([lib/social-login.ts](../lib/social-login.ts)); mindkét Supabase beállítva (2026. december 19.). Kell hozzá: a Google Cloudban androidos kliens csomagnévvel és az aláírás SHA-1 ujjlenyomatával (változatonként és kulcsonként), iOS-es kliens csomagazonosítónként (`GOOGLE_IOS_CLIENT_IDS`); a Supabase Google-szolgáltatójának „Client IDs” mezőjében a webes és az iOS-es kliensek, az Apple-szolgáltatóban a két csomagazonosító.
- **Apple-belépés visszavonása fióktörléskor** (az App Store szabálya): a Swift-bővítmény az Apple-belépés után az `authorizationCode`-ot és a csomagazonosítót is visszaadja, a lap elküldi az `/api/auth/apple-token` végpontnak, a szerver refresh tokenre váltja és az `apple_signin_tokens` táblába menti (csak a szerver látja). A fióktörlés (`/api/account/delete`, a webről is) előbb visszavonja az Apple-nél, utána töröl; ha nem sikerül, naplóz és töröl. Kód: [lib/apple-signin.ts](../lib/apple-signin.ts). Titkok (Vercel, Preview és Production): `APPLE_SIWA_KEY_ID`, `APPLE_SIWA_KEY_P8` (Apple Developer › Keys, „Sign in with Apple” jogú kulcs); a Team ID a kódban van. A régebbi appal belépett fiókok tokenje a következő Apple-belépéskor pótlódik.
- **Linkek az appban** (Universal Links, App Links): a matrozkereso.com levelekben szereplő címei (megerősítés, új jelszó, meghívó, hirdetés, csapat) a telepített appban nyílnak meg, ott a webnézet tölti be őket (MainActivity `onNewIntent`, SceneDelegate → `AppViewController.openAppLink`). A lista: [lib/app-links.ts](../lib/app-links.ts) és az AndroidManifest (egy teszt őrzi, hogy egyezzenek); az ellenőrző fájlok: `/.well-known/apple-app-site-association`, `/.well-known/assetlinks.json`. iPhone-on a domaint az [App.entitlements](ios/App/App/App.entitlements) adja (a teszt appnál a sync.mjs írja át), Androidon a `appLinkHost` a build.gradle-ben. Az androidos ujjlenyomat most a fejlesztői gép debug kulcsáé; a Play Áruházhoz a Google aláíró kulcsáé is kell (Play Console › Az alkalmazás integritása).
- **Push-értesítés** (Firebase Cloud Messaging, `@capacitor-firebase/messaging`): Firebase-projekt `matrozkereso` (matrozkereso@gmail.com), négy app (Android és iPhone, éles és teszt). Androidon a [google-services.json](android/app/google-services.json) mindkét változatot tartalmazza; iPhone-on a [GoogleService-Info.plist](ios/App/App/GoogleService-Info.plist) az élesé, a teszt építésnél a `sync.mjs ios teszt` a [GoogleService-Info-Teszt.plist](ios/App/App/GoogleService-Info-Teszt.plist)-et másolja a helyére. Ezek nem titkosak (a repóban vannak). iPhone-on az Apple push-kulcsa (.p8) a Firebase-ben van (Project settings › Cloud Messaging), a jogosultság az [App.entitlements](ios/App/App/App.entitlements)-ben (`aps-environment`), az AppDelegate adja tovább az Apple azonosítóját. Az értesítés ikonja Androidon `res/drawable/ic_stat_matroz.xml`. A lap oldala: [lib/push-client.ts](../lib/push-client.ts) (engedély az első jelentkezés vagy csapatba lépés után, regisztráció, koppintásra a megfelelő oldal), [components/push-bridge.tsx](../components/push-bridge.tsx) (Androidon a nyitott appban felül sáv; iPhone-on a rendszer mutatja); a szerver: [lib/push.ts](../lib/push.ts), titok: `FIREBASE_SERVICE_ACCOUNT` (Vercel).
- **Megosztás** (`@capacitor/share`): a hirdetés és a csapatmeghívó linkje az appban a telefon megosztó ablakával megy ([lib/native-share.ts](../lib/native-share.ts)); a böngészőben a `navigator.share` (érintőképernyőn), ahol az sincs, a link másolása. Androidon a webnézet nem ismeri a `navigator.share`-t, ezért kell a bővítmény; a régebbi appváltozatban (bővítmény nélkül) a böngészős út marad. A bezárás („Share canceled”) nem hiba.
- **Külső linkek**: a Capacitor minden más címet (Facebook, térkép, e-mail, telefon) a telefon böngészőjében vagy alkalmazásában nyit meg.
- **Hálózat nélkül**: [www/offline.html](www/offline.html), 5 másodpercenként csendben újrapróbálja, és betölt, amint visszajön a net. Androidon ez a lap a mellékfájlokat nem éri el, ezért minden benne van.
- **Ikon és nyitókép**: `npm run assets` ([scripts/generate-assets.mjs](scripts/generate-assets.mjs)) a logóból.

## Android építése Windowson

Eszközök (rendszergazdai jog nélkül, a `%LOCALAPPDATA%\MatrozDev` mappában): JDK 21 (Temurin), Android SDK parancssori eszközei, `platforms/android-37.0`, `build-tools/37.0.0`, `emulator`, `system-images/android-37.0/google_apis/x86_64`. Az `android/local.properties` az SDK helyét adja meg (nincs a repóban). Az emulátorhoz a Windows hipervizora (Windows Hypervisor Platform) kell.

```
cd mobile
npm ci
npm run sync                 # a web és a konfiguráció a natív projektbe, a teszt változaté is
cd android
set JAVA_HOME=%LOCALAPPDATA%\MatrozDev\jdk-21.0.13.1+2
gradlew assembleTesztDebug   # app/build/outputs/apk/teszt/debug/app-teszt-debug.apk
```

### Csomag a Google Playre

Saját PowerShell-ablakban, a projekt mappájában:

```
powershell -ExecutionPolicy Bypass -File mobile\scripts\android-release.ps1
```

A [szkript](scripts/android-release.ps1) az első futáskor létrehozza a feltöltési kulcsot (`%USERPROFILE%\matrozkereso-kulcsok\upload.jks`, a repón kívül), bekéri a jelszavát, szinkronizál, és elkészíti az aláírt csomagot (`Downloads\bolti-anyag\android\matrozkereso-eles.aab`), mellé a kulcs ujjlenyomatait. A jelszó nem kerül fájlba. Új bolti változat előtt a `versionCode`-ot növelni kell a [build.gradle](android/app/build.gradle)-ben. A Play Áruházból telepített appot a Google saját kulcsa írja alá (Play App Signing), ezért az App Linkshez és a Google-belépéshez annak az ujjlenyomata kell.

A kicsinyített (R8) éles változat emulátoron a `gradlew assembleElesRelease -PprobaAlairas` paranccsal próbálható (a fejlesztői kulccsal aláírva).

## iPhone

Mac nincs: az iOS-építés a GitHub Actions macOS-gépén fut ([.github/workflows/ios.yml](../.github/workflows/ios.yml)), és onnan megy a TestFlightra. A `npx cap sync ios` Windowson nem fut le (szimbolikus linket hozna létre), ez a macOS-gépen történik.

- **Két app az App Store Connectben**: Matrózkereső (`com.matrozkereso.app`, www) és Matrózkereső Teszt (`com.matrozkereso.app.teszt`, test., csak belső tesztre). A teszt azonosítóját és nevét a `node scripts/sync.mjs ios teszt` írja át az építéskor.
- **Indítás**: magától, ha a `test` ágon a `mobile/` változik (teszt változat). Kézzel (Actions › iPhone (TestFlight) › Run workflow, teszt vagy éles) csak akkor, ha a munkafolyamat a `main`-en is megvan.
- **Aláírás**: az Xcode automatikus aláírása az App Store Connect API-kulcsával (Admin szerep; titkok: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`). A tanúsítványt az Apple kezeli, a repóban nincs.
- **Buildszám**: a futás sorszáma és próbálkozása (például 2.1); a verziószám a projektben (`MARKETING_VERSION`).
- **TestFlight**: a teszt appnál a „Fejleszto” belső csoport minden új buildet magától megkap.
