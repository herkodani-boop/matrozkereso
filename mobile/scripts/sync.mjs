// A Capacitor-szinkron (npx cap sync) mindkét androidos változatra. A main az éles konfigurációt kapja
// (www.matrozkereso.com), a `teszt` változat saját capacitor.config.json-t és hálózat nélküli lapot (test.matrozkereso.com).
// Futtatás a mobile mappából: npm run sync. iPhone-on (a macOS-es építésben): node scripts/sync.mjs ios [teszt].
import { execSync } from "node:child_process"
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const platform = process.argv[2] ?? "android"
// iPhone-on egy építés egy változat: a második argumentum „teszt” esetén a test.matrozkereso.com.
const iosTest = platform === "ios" && process.argv[3] === "teszt"

async function loadConfig(env) {
  if (env) process.env.MATROZ_ENV = env
  else delete process.env.MATROZ_ENV
  // A ?env= miatt a Node újra kiértékeli a fájlt a másik környezettel.
  const module = await import(`../capacitor.config.ts?env=${env ?? "eles"}`)
  return module.default
}

// A hálózat nélküli lap (www/offline.html) az éles címmel készül; más változatnál a benne álló cím cserélődik.
const ELES_URL_LINE = 'window.MATROZ_APP_URL = "https://www.matrozkereso.com"'
function offlinePage(url) {
  const page = readFileSync(join(root, "www/offline.html"), "utf8")
  if (!page.includes(ELES_URL_LINE)) throw new Error("A www/offline.html-ben nincs meg az éles cím sora.")
  return page.replace(ELES_URL_LINE, `window.MATROZ_APP_URL = ${JSON.stringify(url)}`)
}

const eles = await loadConfig(null)
if (eles.server.url !== "https://www.matrozkereso.com") throw new Error(`Váratlan éles cím: ${eles.server.url}`)
execSync(`npx cap sync ${platform}`, { cwd: root, stdio: "inherit", env: { ...process.env, MATROZ_ENV: iosTest ? "test" : "" } })

if (iosTest) {
  const teszt = await loadConfig("test")
  writeFileSync(join(root, "ios/App/App/public/offline.html"), offlinePage(teszt.server.url))
  // A teszt külön app az App Store Connectben (com.matrozkereso.app.teszt, „Matrózkereső Teszt”), mint Androidon,
  // így mellette elfér az éles is. Ez a három, a repóban tárolt fájlt módosítja: csak a macOS-es építésben fusson.
  replaceIn("ios/App/App.xcodeproj/project.pbxproj", "PRODUCT_BUNDLE_IDENTIFIER = com.matrozkereso.app;", "PRODUCT_BUNDLE_IDENTIFIER = com.matrozkereso.app.teszt;", 2)
  replaceIn("ios/App/App/Info.plist", "<string>Matrózkereső</string>", "<string>Matrózkereső Teszt</string>", 1)
  // A linkek és a jelszókezelő a teszt domainjéhez tartoznak (applinks, webcredentials).
  replaceIn("ios/App/App/App.entitlements", ":www.matrozkereso.com</string>", ":test.matrozkereso.com</string>", 2)
  // A Firebase (push-értesítés) a teszt app saját azonosítójával.
  copyFileSync(join(root, "ios/App/App/GoogleService-Info-Teszt.plist"), join(root, "ios/App/App/GoogleService-Info.plist"))
  console.log(`iPhone, teszt változat: ${teszt.server.url}, com.matrozkereso.app.teszt`)
}

function replaceIn(file, from, to, count) {
  const path = join(root, file)
  const text = readFileSync(path, "utf8")
  const found = text.split(from).length - 1
  if (found !== count) throw new Error(`${file}: ${count} helyett ${found} találat erre: ${from}`)
  writeFileSync(path, text.replaceAll(from, to))
}

if (platform === "android") {
  const teszt = await loadConfig("test")
  const main = JSON.parse(readFileSync(join(root, "android/app/src/main/assets/capacitor.config.json"), "utf8"))
  const config = { ...main, server: { ...main.server, url: teszt.server.url }, android: { ...main.android, ...teszt.android } }
  const assets = join(root, "android/app/src/teszt/assets")
  mkdirSync(join(assets, "public"), { recursive: true })
  writeFileSync(join(assets, "capacitor.config.json"), JSON.stringify(config, null, "\t") + "\n")
  writeFileSync(join(assets, "public/offline.html"), offlinePage(teszt.server.url))
  console.log(`A teszt változat: ${teszt.server.url}`)
}
