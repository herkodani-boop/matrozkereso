// Egyetlen SQL fájlba fűzi, ami egy adatbázisról még hiányzik, hogy ne egyenként kelljen futtatni.
//
//   node scripts/build-rollout-sql.mjs eles    → supabase/rollout/eles-csomag.sql (előbb mentést készít)
//   node scripts/build-rollout-sql.mjs teszt   → supabase/rollout/teszt-csomag.sql
//
// Futtatás: Supabase SQL Editor → a teljes fájl beillesztése → Run. Az egész egy tranzakció: ha bármelyik
// lépés hibázik, semmi nem változik. Az eredmény a migration-status.sql listája; minden sor true vagy null legyen.
// A csomagok a forrásfájlokból készülnek, ezért nincsenek a repóban.
import fs from "node:fs"

const BUNDLES = {
  // A 2026. november 29-i állapot szerint az élesről hiányzó migrációk, plusz az azóta készültek.
  eles: {
    backup: true,
    files: [
      "data-consistency-migration.sql",
      "admin-users-migration.sql",
      "admin-platform-migration.sql",
      "ad-reports-migration.sql",
      "owner-delete-listing-migration.sql",
      "ad-report-review-migration.sql",
      "boats-insert-rls-migration.sql",
      "boats-select-returning-rls-migration.sql",
      "admin-listing-report-reasons-migration.sql",
      "email-log-migration.sql",
      "access-rules-migration.sql",
      "team-links-and-mail-migration.sql",
      "error-log-migration.sql",
      "event-withdrawals-migration.sql",
      "listing-follows-event-migration.sql",
    ],
  },
  // Ami a legutóbbi (2026. december 10-i) futtatás óta készült.
  teszt: { backup: false, files: ["listing-follows-event-migration.sql"] },
}

const name = process.argv[2]
const bundle = BUNDLES[name]
if (!bundle) throw new Error("Add meg, melyik csomag kell: eles vagy teszt.")

const MIGRATIONS = "supabase/migrations"

const read = (path) => fs.readFileSync(path, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim()
const section = (title, sql) => {
  if (/^\s*(begin|commit|rollback)\s*;/im.test(sql)) throw new Error(`${title}: saját tranzakciót kezel, nem fűzhető csomagba.`)
  if ((sql.match(/\$\$/g) ?? []).length % 2 !== 0) throw new Error(`${title}: páratlan számú $$.`)
  if (!sql.endsWith(";")) throw new Error(`${title}: a végén hiányzik a pontosvessző.`)
  return `-- ===== ${title} =====\n${sql}\n`
}

const parts = [`-- ${name === "eles" ? "Éles" : "Teszt"} csomag, készült: ${new Date().toISOString().slice(0, 16).replace("T", " ")} (UTC)\n`]
if (bundle.backup) {
  // A mentés végi ellenőrző lekérdezés kimarad: a szerkesztő csak az utolsó eredményt mutatja.
  const backup = read("supabase/rollout/backup-public-tables.sql").split("\nselect tabla,")[0].trim()
  parts.push(section("mentés a mentes_elesites sémába", backup))
}
for (const file of bundle.files) parts.push(section(file, read(`${MIGRATIONS}/${file}`)))
parts.push(section("ellenőrzés", read("supabase/rollout/migration-status.sql")))

const target = `supabase/rollout/${name}-csomag.sql`
fs.writeFileSync(target, parts.join("\n"))
console.log(`${target}: ${bundle.files.length} migráció, ${fs.readFileSync(target, "utf8").split("\n").length} sor`)
