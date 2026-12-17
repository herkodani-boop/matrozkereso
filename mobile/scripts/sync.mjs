// A Capacitor-szinkron (npx cap sync) mindkét androidos változatra. A main az éles konfigurációt kapja
// (www.matrozkereso.com), a `teszt` változat saját capacitor.config.json-t és app-url.js-t (test.matrozkereso.com).
// Futtatás a mobile mappából: npm run sync. iPhone-on: MATROZ_ENV=test npx cap sync ios (a macOS-es építésben).
import { execSync } from "node:child_process"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const platform = process.argv[2] ?? "android"

async function loadConfig(env) {
  if (env) process.env.MATROZ_ENV = env
  else delete process.env.MATROZ_ENV
  // A ?env= miatt a Node újra kiértékeli a fájlt a másik környezettel.
  const module = await import(`../capacitor.config.ts?env=${env ?? "eles"}`)
  return module.default
}

const appUrl = (url) =>
  `// A mobile/scripts/sync.mjs írja a capacitor.config.ts alapján.\nwindow.MATROZ_APP_URL = ${JSON.stringify(url)}\n`

const eles = await loadConfig(null)
writeFileSync(join(root, "www/app-url.js"), appUrl(eles.server.url))
execSync(`npx cap sync ${platform}`, { cwd: root, stdio: "inherit", env: { ...process.env, MATROZ_ENV: "" } })

if (platform === "android") {
  const teszt = await loadConfig("test")
  const main = JSON.parse(readFileSync(join(root, "android/app/src/main/assets/capacitor.config.json"), "utf8"))
  const config = { ...main, server: { ...main.server, url: teszt.server.url }, android: { ...main.android, ...teszt.android } }
  const assets = join(root, "android/app/src/teszt/assets")
  mkdirSync(join(assets, "public"), { recursive: true })
  writeFileSync(join(assets, "capacitor.config.json"), JSON.stringify(config, null, "\t") + "\n")
  writeFileSync(join(assets, "public/app-url.js"), appUrl(teszt.server.url))
  console.log(`A teszt változat: ${teszt.server.url}`)
}
