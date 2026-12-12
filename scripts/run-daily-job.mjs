// A napi futás kézi indítása (összefoglaló levelek, üzemeltetői jelentés). A teszten nincs időzítés, ott ezzel próbálható.
//
//   node scripts/run-daily-job.mjs https://test.matrozkereso.com
//   node scripts/run-daily-job.mjs https://test.matrozkereso.com --heti   (a heti jelentést is elküldi)
//
// A kulcsot a .env.local fájlból származtatja, ezért csak ahhoz a projekthez működik, amelyikre az mutat.
// Valódi leveleket küld azoknak, akiknek a csapatában történt valami.
import fs from "node:fs"
import { createHmac } from "node:crypto"

const site = (process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? "http://localhost:3000").replace(/\/$/, "")
const weekly = process.argv.includes("--heti")
const line = fs.readFileSync(".env.local", "utf8").split(/\r?\n/).find((row) => row.startsWith("SUPABASE_SERVICE_ROLE_KEY="))
const secret = line?.slice(line.indexOf("=") + 1).replace(/^"|"$/g, "")
if (!secret) throw new Error("A .env.local fájlból hiányzik a szerver kulcsa.")

const key = createHmac("sha256", secret).update("matrozkereso:napi-futas:1").digest("hex")
const response = await fetch(`${site}/api/cron/daily${weekly ? "?heti=1" : ""}`, { headers: { "x-job-key": key } })
console.log(response.status, JSON.stringify(await response.json().catch(() => null), null, 2))
