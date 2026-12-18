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
- **A telefon szélei**: az appban `viewport-fit=cover`, a fejléc a felső sáv alá nyúlik, a lapok és értesítések az alsó sáv fölött maradnak (`env(safe-area-inset-*)`, böngészőben 0).
- **A fejléc színe**: a rendszersávok ikonjai a készülék világos vagy sötét módját követik (SystemBars), mögöttük az oldal fejléce látszik.
- **Android vissza gomb**: [components/native-app-bridge.tsx](../components/native-app-bridge.tsx): előbb a nyitott ablakot zárja be, aztán visszalép, a kezdő oldalon a háttérbe teszi az appot.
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

Mac nincs: az iOS-építés a GitHub Actions macOS-gépén fut majd, ha az Apple visszaigazolta a fejlesztői tagságot. A `npx cap sync ios` Windowson nem fut le (szimbolikus linket hozna létre), ez a macOS-gépen történik.
