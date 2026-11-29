# Élesítés lépésről lépésre

Az első élesítés lényege: a `test` ágon lévő új változat átkerül a `main`-re, ami a www.matrozkereso.com-on fut. Előtte az éles adatbázist és a szolgáltatások beállításait kell rendbe tenni.

**A sorrend kötelező: előbb az adatbázis, utána a kód.** Az új kód minden bejelentkezett kérésnél meghívja az `is_active_user` adatbázis-függvényt (`admin-platform-migration.sql`). Ha ez hiányzik, minden API-hívás hibával tér vissza.

## 1. Melyik Supabase projekt melyik

A két projekt a Supabase-ben: **matrozkereso** (éles) és **matrozkereso test** (teszt).

- [ ] A Vercelen (Settings → Environment Variables) ellenőrizd, hogy a Production környezet `NEXT_PUBLIC_SUPABASE_URL` értéke a matrozkereso, a Preview környezeté a matrozkereso test projektre mutat. A tesztelés így nem az éles felhasználók adatain történik.

## 2. Az éles adatbázis

A [supabase/rollout/migration-status.sql](supabase/rollout/migration-status.sql) 2026. november 29-i eredménye: a teszt teljes, az élesről nyolc migráció hiányzik. Az élest nem kell újraépíteni, elég pótolni (a meglévő adatok maradnak).

**Mikor:** közvetlenül a kiadás (7. pont) előtt, egy csendes időszakban. A pótlás után a régi oldalon a hirdetés törlése már nem működik, az új kód pedig a pótlás nélkül nem működik, ezért a kettő között ne teljen el sok idő.

- [ ] Előtte ments: Database → Backups, vagy ha az ingyenes csomagon nincs mentés, a Table Editorból exportáld a fontos táblákat (`users`, `boats`, `ads`, `applications`, `boat_team_members`, `boat_events`, `boat_event_attendees`).
- [ ] Az éles (matrozkereso) projekt SQL Editorában futtasd le egyenként, ebben a sorrendben:
  1. [data-consistency-migration.sql](data-consistency-migration.sql): csak az `ads.is_active` oszlopot és két indexet pótolja. A korábbi, adatot átíró lépéseit kivettük belőle, mert a több posztos hirdetéseket egyetlen posztra vágták volna vissza.
  2. [admin-users-migration.sql](admin-users-migration.sql)
  3. [admin-platform-migration.sql](admin-platform-migration.sql): ettől működik az új kód (`is_active_user`).
  4. [ad-reports-migration.sql](ad-reports-migration.sql)
  5. [owner-delete-listing-migration.sql](owner-delete-listing-migration.sql)
  6. [ad-report-review-migration.sql](ad-report-review-migration.sql)
  7. [boats-insert-rls-migration.sql](boats-insert-rls-migration.sql): ártalmatlan, ugyanazt a szabályt teszi fel újra.
  8. [boats-select-returning-rls-migration.sql](boats-select-returning-rls-migration.sql)
  9. [admin-listing-report-reasons-migration.sql](admin-listing-report-reasons-migration.sql): a lejárt, törölt hirdetéseknél kitölti a törlés okát, mást nem módosít.
- [ ] Ellenőrzés: újra a `migration-status.sql` az élesen. Minden sor `true` vagy `null`.
- [ ] Admin jog magadnak az élesen. A felhasználói azonosítód az Authentication → Users listában található: `insert into public.admin_users (user_id) values ('<felhasználói azonosító>');`

A teljes séma a repóba is menthető: a teszten futtasd a [supabase/rollout/schema-export.sql](supabase/rollout/schema-export.sql) fájlt, és az eredmény cella tartalmát mentsd `supabase/schema.sql` néven. Ebből egy üres Supabase projekt bármikor újraépíthető (például egy új teszt adatbázis), az élesítéshez nem kötelező.

## 3. Supabase Auth az éles projekten

- [ ] Authentication → URL Configuration:
  - Site URL: `https://www.matrozkereso.com`
  - Redirect URLs: `https://www.matrozkereso.com/**` és `https://matrozkereso.com/**`. A megerősítés (`/auth/confirm`) és a jelszó-visszaállítás (`/reset-password`) ide irányít vissza.
- [ ] A teszt projekten a Redirect URLs: `https://test.matrozkereso.com/**` és `http://localhost:3000/**`.
- [ ] Authentication → Emails → SMTP Settings: saját SMTP a Resenddel. A beépített küldő óránként csak pár levelet enged, élesre nem jó.
  - Host: `smtp.resend.com`, port: `465`, felhasználó: `resend`, jelszó: egy Resend API-kulcs.
  - Feladó: `no-reply@matrozkereso.com`, név: `Matrózkereső`.
  - Utána az Authentication → Rate Limits alatt emeld meg az óránkénti levélkorlátot.
- [ ] Authentication → Emails → Templates: a magyar sablonokat (regisztráció megerősítése, jelszó-visszaállítás, e-mail-cím módosítása) másold át a teszt projektből.
- [ ] Csomag: az ingyenes csomagon nincs automatikus mentés, és a projekt egy hét inaktivitás után leáll. Élesre a Pro csomag ajánlott.

## 4. Vercel

- [ ] Settings → Environment Variables. A változók listája és magyarázata a [.env.example](.env.example) fájlban van.
  - Production: az éles Supabase kulcsai, `NEXT_PUBLIC_APP_URL=https://www.matrozkereso.com`, a Resend kulcs és feladó, `NEXT_PUBLIC_TEST_MODE=false`.
  - Preview: a teszt Supabase kulcsai, `NEXT_PUBLIC_APP_URL=https://test.matrozkereso.com`, a `NEXT_PUBLIC_TEST_MODE` maradjon üresen.
- [ ] Domains: a www.matrozkereso.com a Productionhöz (`main` ág), a test.matrozkereso.com a `test` ághoz tartozik.
- [ ] Csomag: a Hobby csomag nem kereskedelmi használatra szól. Ha a Matrózkereső vállalkozásként működik, a Pro csomag kell.

## 5. E-mail (Resend)

- [x] A matrozkereso.com domain hitelesítve: a DKIM és a DMARC rekord megvan (2026. november 29-én ellenőrizve).
- [x] A rendszerlevelekre adott válasz a matrozkereso@gmail.com címre megy (`RESEND_REPLY_TO`), mert a feladó címnek nincs postafiókja.
- [ ] Ha saját címen (például hello@matrozkereso.com) is fogadnál leveleket, ahhoz levéltovábbítás vagy postafiók kell a domainhez.

## 6. Jogi szövegek

Az ÁSZF és az adatkezelési tájékoztató 2026. november 29-én frissült. Benne van a 18 éves korhatár, a csapattagok és a kapitány elérhetőségének láthatósága, az adatfeldolgozók (Supabase, Vercel, Resend), a tárhelyszolgáltató adatai, a biztonsági és felelősségi rész, a bejelentés és moderálás, a megőrzési idők és a panaszkezelés. A regisztrációnál a jelölőnégyzet most a 18 éves kijelentést és az adatkezelési tájékoztató megismerését is tartalmazza.

- [ ] A kiadás napján írd át mindkét oldalon a „Hatályos” dátumot a kiadás dátumára.
- [ ] Érdemes jogásszal átnézetni, különösen a tárhelyszolgáltató (Vercel) címét és e-mail-címét, valamint a békéltető testületre vonatkozó részt.

## 7. Kiadás

- [ ] Az 1., 3. és 4. lépés kész.
- [ ] Közvetlenül előtte a 2. lépés: a hiányzó migrációk az élesen, és a `migration-status.sql` rendben.
- [ ] GitHubon PR a `test` ágról a `main`-re, a változások átnézése, majd merge.
- [ ] A Vercel automatikusan kiadja a `main`-t a www.matrozkereso.com-ra.
- [ ] Füstteszt (8. pont).
- [ ] Nincs „Tesztüzem” sáv. A https://www.matrozkereso.com/robots.txt engedi a nyilvános oldalakat, a https://www.matrozkereso.com/sitemap.xml az éles címeket sorolja.
- [ ] Megosztási előnézet: a Facebook Sharing Debuggerben „Scrape Again” a www.matrozkereso.com-ra.

## 8. Füstteszt élesben

Két fiókkal (egy kapitány, egy csapattag), valódi e-mail-címekkel:

- [ ] Vendégként: kezdőlap, szabad helyek, egy hirdetés részletei.
- [ ] Regisztráció: megérkezik a megerősítő levél, a link működik, megjön az üdvözlő levél.
- [ ] Jelszó-visszaállítás: megjön a levél, az új jelszóval be lehet lépni.
- [ ] Kapitány: hajó felvétele képpel, esemény, hirdetés, csapatmeghívó levél.
- [ ] Csapattag: a meghívó elfogadása, válasz egy eseményre (a kapitány csengőjében megjelenik), Csapataim oldal.
- [ ] Jelentkezés hirdetésre: a kapitány levelet kap. Elfogadás után a jelentkező levelet kap a kapitány elérhetőségével.
- [ ] Üzenet a résztvevőknek: megérkezik, és a válasz a kapitányhoz megy.
- [ ] Admin: a /admin oldal megnyílik.
- [ ] Fióktörlés egy próbafiókkal.

## 9. Az első hetekben

- [ ] Hibák figyelése: Vercel → Logs. Érdemes egy hibakövetőt is bekötni (például a Sentry ingyenes csomagját).
- [ ] Lágy indulás: 2–3 kapitány a teljes csapatával, és a visszajelzéseik gyűjtése.
- [ ] Rendszeres adatbázis-mentés, ha nem a Pro csomagon vagytok.
