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

## iPhone

Mac nincs: az iOS-építés a GitHub Actions macOS-gépén fut ([.github/workflows/ios.yml](../.github/workflows/ios.yml)), és onnan megy a TestFlightra. A `npx cap sync ios` Windowson nem fut le (szimbolikus linket hozna létre), ez a macOS-gépen történik.

- **Két app az App Store Connectben**: Matrózkereső (`com.matrozkereso.app`, www) és Matrózkereső Teszt (`com.matrozkereso.app.teszt`, test., csak belső tesztre). A teszt azonosítóját és nevét a `node scripts/sync.mjs ios teszt` írja át az építéskor.
- **Indítás**: magától, ha a `test` ágon a `mobile/` változik (teszt változat). Kézzel (Actions › iPhone (TestFlight) › Run workflow, teszt vagy éles) csak akkor, ha a munkafolyamat a `main`-en is megvan.
- **Aláírás**: az Xcode automatikus aláírása az App Store Connect API-kulcsával (Admin szerep; titkok: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`). A tanúsítványt az Apple kezeli, a repóban nincs.
- **Buildszám**: a futás sorszáma és próbálkozása (például 2.1); a verziószám a projektben (`MARKETING_VERSION`).
- **TestFlight**: a teszt appnál a „Fejleszto” belső csoport minden új buildet magától megkap.
