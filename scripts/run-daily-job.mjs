// A napi futás kézi indítása (összefoglaló levelek, üzemeltetői jelentés). A teszten nincs időzítés, ott ezzel próbálható.
//
//   node scripts/run-daily-job.mjs https://test.matrozkereso.com
//   node scripts/run-daily-job.mjs https://test.matrozkereso.com --heti   (a heti jelentést is elküldi)
//   node scripts/run-daily-job.mjs https://test.matrozkereso.com --csak-heti   (csak a heti jelentés megy ki, és kiírja)
//   node scripts/run-daily-job.mjs https://test.matrozkereso.com --csak-szabad-hely cim@pelda.hu
//       (csak a szabad hely értesítés, és csak erre a címre; más nem kap levelet)
//
// A kulcsot a .env.local fájlból származtatja, ezért csak ahhoz a projekthez működik, amelyikre az mutat.
// Valódi leveleket küld azoknak, akiknek a csapatában történt valami (a --csak-heti nem, csak az üzemeltetőnek).
import fs from "node:fs"
import { createHmac } from "node:crypto"

const alertIndex = process.argv.indexOf("--csak-szabad-hely")
const alertEmail = alertIndex >= 0 ? process.argv[alertIndex + 1] : null
if (alertIndex >= 0 && !alertEmail?.includes("@")) throw new Error("A --csak-szabad-hely után add meg a címet.")
const site = (process.argv.slice(2).find((arg, index, args) => !arg.startsWith("--") && args[index - 1] !== "--csak-szabad-hely") ?? "http://localhost:3000").replace(/\/$/, "")
const query = alertEmail ? `?szabadhely=${encodeURIComponent(alertEmail)}` : process.argv.includes("--csak-heti") ? "?heti=csak" : process.argv.includes("--heti") ? "?heti=1" : ""
const line = fs.readFileSync(".env.local", "utf8").split(/\r?\n/).find((row) => row.startsWith("SUPABASE_SERVICE_ROLE_KEY="))
const secret = line?.slice(line.indexOf("=") + 1).replace(/^"|"$/g, "")
if (!secret) throw new Error("A .env.local fájlból hiányzik a szerver kulcsa.")

const key = createHmac("sha256", secret).update("matrozkereso:napi-futas:1").digest("hex")
const response = await fetch(`${site}/api/cron/daily${query}`, { headers: { "x-job-key": key } })
const body = await response.json().catch(() => null)
const { text, ...result } = body ?? {}
console.log(response.status, JSON.stringify(body && result, null, 2))
if (text) console.log(`\n${text}`)
