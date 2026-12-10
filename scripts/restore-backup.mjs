// Visszaállítás a napi mentésből (lib/backup.ts). Csak a hiányzó sorokat teszi vissza, meglévőt nem ír felül.
//
//   node scripts/restore-backup.mjs                               → a mentések listája
//   node scripts/restore-backup.mjs 2027-01-20                    → mi hiányzik most ahhoz képest
//   node scripts/restore-backup.mjs 2027-01-20 boat_events,boats  → ezeknek a tábláknak a hiányzó sorait visszateszi
//
// A .env.local fájlban megadott projekten dolgozik. A sorrend számít: előbb az, amire más hivatkozik (users, boats,
// boat_events, ads, utána a többi). Törölt fiókot nem hoz vissza, csak a profiladatait, ha a fiók még megvan.
import fs from "node:fs"
import { gunzipSync } from "node:zlib"
import { createClient } from "@supabase/supabase-js"

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter((line) => /^[A-Z_]+=/.test(line)).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).replace(/^"|"$/g, "")]),
)
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const storage = admin.storage.from("mentesek")
const [day, wanted] = process.argv.slice(2)
console.log(`Projekt: ${env.NEXT_PUBLIC_SUPABASE_URL}`)

async function listBackups() {
  const { data, error } = await storage.list("", { limit: 100, sortBy: { column: "name", order: "desc" } })
  if (error) throw error
  console.log(data.map((file) => `${file.name.replace(".json.gz", "")}  ${Math.ceil((file.metadata?.size ?? 0) / 1024)} KB`).join("\n") || "Még nincs mentés.")
}

// restore: ezeknek a tábláknak a hiányzó sorait visszateszi; üresen csak összehasonlít.
async function compare(restore) {
  const { data: file, error: downloadError } = await storage.download(`${day}.json.gz`)
  if (downloadError) throw downloadError
  const backup = JSON.parse(gunzipSync(Buffer.from(await file.arrayBuffer())).toString("utf8"))
  for (const table of restore) if (!backup.tables[table]) throw new Error(`Nincs ilyen tábla a mentésben: ${table}`)

  for (const table of restore.length > 0 ? restore : Object.keys(backup.tables)) {
    const rows = backup.tables[table]
    const key = rows[0] && "id" in rows[0] ? "id" : "user_id"
    const present = new Set()
    for (let start = 0; start < rows.length; start += 100) {
      const { data, error } = await admin.from(table).select(key).in(key, rows.slice(start, start + 100).map((row) => row[key]))
      if (error) throw error
      for (const row of data) present.add(row[key])
    }
    const missing = rows.filter((row) => !present.has(row[key]))
    console.log(`${table}: ${rows.length} a mentésben, ${missing.length} hiányzik`)
    if (restore.length === 0 || missing.length === 0) continue
    const { error } = await admin.from(table).insert(missing)
    console.log(error ? `  HIBA: ${error.message}` : `  visszatéve: ${missing.length}`)
  }
}

if (day) await compare(wanted ? wanted.split(",") : [])
else await listBackups()
