# Matrózkereső: terv és élesítés

A projekt egyetlen teendőlistája. Elöl az ütemterv és a döntések, utána a feladatok, a végén a kiadás pontos lépései. Utolsó átnézés: 2026. december 22.

## 1. Hol tartunk

- **Kiadás:** december 11-én kiment az élesre (6.2), a próbaüzem és a nyílt indulás funkcióival együtt. Azóta élesen: moderálás, MI-agentek (üzemeltető, heti jelentés, ügyfélszolgálat, marketing), a szerep a hajót követi, levélkorlátok, e-mail-cím módosítása, a Szabad helyek átalakítása (4.6), a letiltás és bejelentés (4.7), az egységes helyszín, az alsó menüsor, a betöltési vázak, az app belépése, push-értesítése és telefonos csiszolása (4.8), a felugró ablakok iPhone-os javítása, és az Apple-belépés visszavonása fióktörléskor. December 22-én a hajó törlése is. Utolsó kiadás: december 22. (`main` = ba42b5e). Kiadásra vár: a Google Play feltöltési kulcsának ujjlenyomata az App Linkshez ([lib/app-links.ts](lib/app-links.ts)); a zárt teszt előtt kell élesre, és az első Play-feltöltés után a Google saját aláíró kulcsáé is. Hogy mi vár kiadásra: `git log origin/main..origin/test`.
- **Adatbázis:** mindkét projekten minden migráció megvan (`supabase/migrations/`, állapot: `supabase/rollout/migration-status.sql`), a teszt sémája a `supabase/schema.sql`-ben. Az éles időzóna-eltérést és a régi oszlopokat december 15-én rendeztük (4.4); a kiadáskori `mentes_elesites` mentés törlése (6.5) még hátra van. A saját levélküldő, a Site URL és a magyar levélsablonok beállítva.
- **Próbaüzem funkciói:** a meghívó link, a csapatlevelek, a találkozó és a 4.2 többi pontja kint van az élesen. A heti jelentés csapatonként mutatja a próbaüzem mércéit (7.).
- **Nyílt indulás:** a 4.3 minden pontja kint van az élesen. A szövegek a „Kampányszövegek” dokumentumban vannak a claude.ai-on, csak a te fiókodból nyílik meg.
- **Éles adatok:** december 11-én a mintaadatok törölve, azóta valódi fiókok is vannak.
- **Mobilalkalmazás (4.8):** a fiókok megvannak, az 1–4. lépés (alap, belépés, push, csiszolás) kész és élesen kint, kb. három héttel a terv előtt. Az Apple-belépés visszavonása fióktörléskor december 21-én élesen kint (a beküldés feltétele), az éles iOS-változat első buildje is kész. Az 5. lépés (bolti anyag) december 21-én kész: az App Store Connect adatlapja kitöltve (beküldés nélkül), az adatkezelési tájékoztató kiegészítése élesen, az éles próbafiókok megvannak, a DSA-kereskedői státusz „In Review”. Az éles iOS-build (15.1) december 22-én elkészült, és hozzá van rendelve az 1.0-s verzióhoz (beküldés nélkül). Hátra: a Google Play, az Android zárt teszt és az App Store-beküldés (január 15.).
- **Teljes projektátnézés (december 22.):** a tíz sürgős pont és az új feladatok a 11. fejezetben.
- **Jelentkezés menete (december 22., élesen kint, `main` = 2648b27):** a kapitány csak elfogadás után kapja meg a jelentkező elérhetőségét; az elfogadás visszavonásáról levél és értesítés megy, és vele együtt megszűnik a csapatmeghívó. Részletek a 11. fejezetben.
- **Következő lépések:**
  - **Te, az ünnepek előtt:** iPhone-próba TestFlightról (megosztó, értesítésre koppintás, „Kint van a hirdetésed” lap gombjai, lehúzásos frissítés, első éles push az éles appal); a füstteszt telefonon (6.3, a legrégebben csúszó pont); az Apple levéltovábbítója; az első Facebook-poszt kijelentkezve; a DSA-ellenőrzés eredményének figyelése (App Store Connect › Business).
  - **Claude:** a Google Play adatlapja és űrlapjai, a zárt teszt sávja (a fiókigazolásaid után); december 26. után a `mentes_elesites` törlése (jóváhagyással).
  - **Te, minél előbb (legkésőbb január 8.):** a Google Play-fiók igazolásai (4.8), valódi androidos telefonnal; nélkülük a január 15-i zárt teszt csúszik. Az aláírt androidos csomag kész.
  - **Te, január 10-ig:** 12–20 androidos tesztelő és 2–3 kapitány, lehetőleg ugyanazokból a csapatokból.
- **Teszt oldal:** a test.matrozkereso.com marad a fejlesztés helye, „Tesztüzem” sávval.
- **Határidő:** a szövetségi naptárban az első verseny 2027. április 17-én van, az első nagyhajós verseny május 1-jén, a Balatoni Évadnyitó május 8-án. A kapitányok a tavasz előtt szervezik a csapatot, ezért a próbaüzemnek februárban indulnia kell.

## 2. Ütemterv

| Mikor | Mi | Állapot | Te |
|---|---|---|---|
| dec. 10–11. | Javítások, a próbaüzem és a nyílt indulás funkciói, kiadás az élesre (6.) | kész | kész |
| dec. 12–14. | MI-agentek, moderálás, a Meta-alkalmazás élesítése, Search Console és Google-márka, karbantartás (a kapitányi felület felbontása, lint, migrációk rendje, sémamentés), a szerep a hajót követi, levélkorlátok, csapatonkénti mércék, e-mail-cím módosítása | kész | kész |
| dec. 14. | Facebook-belépés (4.5) | elhalasztva | – |
| dec. 14–20. → az ünnepek előtt | Füstteszt telefonon (6.3) | csúszik | 30 perc |
| dec. 20. | Anthropic Console: 5 USD előre feltöltve; a havi keret ráér, ha elfogy, te tölthetsz újra | | ahogy kell |
| december | Felhasználó letiltása és bejelentése, az ÁSZF kiegészítése (4.7) | kész, élesen december 15. | |
| dec. 15. | Éles adatbázis: időzóna-javítás és régi oszlopok (4.4) | kész | kész |
| dec. 26. után | A `mentes_elesites` séma törlése (6.5) | | jóváhagyás |
| dec. 17. – jan. 31. | Mobilalkalmazás (4.8): fiókok, alap, belépés, push-értesítés, bolti anyag, Android zárt teszt (jan. 15-től), App Store-beküldés | 1–4. lépés kész, élesen (dec. 21.) | fiókok kész; iPhone-próba, tesztelők, beküldés |
| dec. 15. | A Szabad helyek átalakítása (4.6), öt lépésben | kész | kész |
| január eleje (jan. 10-ig) | 2–3 kapitány megkérése (Kampányszövegek); a csapataik androidos tagjai az app zárt tesztjébe is kellenek (4.8) | | 30 perc |
| február | **Próbaüzem** 2–3 csapattal (7.) | | heti 10 perc |
| március eleje | Jogász, biztonsági átnézés, Supabase Pro (9.) | | jogász |
| március közepe | **Nyílt indulás** (8.) | | posztok, klubok |
| áprilistól | Szezon (4.4), a próbaüzem tapasztalatai szerint | | ahogy belefér |

**Mikor léphetünk tovább:**

- **A próbaüzembe:** a füstteszt (6.3) hibátlan, az éles időzóna-eltérés javítva, 3 napig nincs szerverhiba, és egy próbacsapat végigment a meghívás → esemény → levél → válasz úton.
- **A nyílt indulásba:** teljesülnek a próbaüzem mércéi (7.), és nincs nyitott súlyos hiba.

Ha valamelyik szakasz csúszik, a nyílt indulás tolódik, a próbaüzem nem maradhat ki.

## 3. Döntések

**Ehhez kell a válaszod:**

- [x] **Munkamód:** a `test` ágra Claude külön kérdés nélkül commitolhat és pusholhat (december 10.). A `main` ághoz és az éles adatbázishoz továbbra is minden alkalommal a jóváhagyásod kell.
- [x] **Vezérlőpultok:** a sürgős SQL-t és a teszt beállításait Claude a te Chrome-odban végezte el (december 10.). Így kapcsolódik: a VS Code-ban írd be, hogy `@browser`.
- [x] **Látványterv:** jóváhagyva december 10-én. A próbaüzem funkciói a januári kiadással mennek ki, nem külön.
- [ ] **Próbacsapatok:** melyik 2–3 kapitányt kérjük meg februárra? Januárig ráér.
- [ ] **Jogász:** átnézeti-e valaki az ÁSZF-et és az adatkezelési tájékoztatót a nyílt indulás előtt?

**Ha nem szólsz, az ajánlás szerint készül:**

| Kérdés | Ajánlás |
|---|---|
| Milyen gyakran menjen levél a csapatnak? | Napi egy összefoglaló, csak ha van újdonság. Azonnal csak a 3 napon belüli esemény változásáról vagy elmaradásáról. |
| Hogyan működjön a meghívó link? | A kapitány bemásolja a csapat csoportjába, és a belépőket egy koppintással jóváhagyja. |
| Legyen „Találkozó” időpont? | Igen, nem kötelező mezőként. |
| Legyen „Talán” válasz? | Nem. A kapitánynak az igen vagy nem segít; ha a próbaüzemben hiányzik, pótoljuk. |
| 18 év alatti születési dátum? | December 11-én a döntésed: nincs korhatár, és az űrlapok nem is említik. Az ÁSZF és az adatkezelési tájékoztató szerint 18 év alatt a szülő vagy más törvényes képviselő beleegyezésével (a jogász még nem nézte). |
| Fizetős csomagok? | A próbaüzem végéig ingyenes marad minden (9.). |

## 4. Feladatok

Minden pont Claude feladata, ha nincs más jelölve.

### 4.1 Javítások a kiadás előtt

**Kész, kint van a teszten:**

- [x] **Elutasítás:** a kapitány elutasíthat, és vissza is vonhatja; a jelentkező levelet kap.
- [x] **Lemondás:** az elfogadott jelentkező a „Mégsem tudok menni” gombbal lemondhatja. Lekerül az eseményről, és a kapitány levelet kap.
- [x] **Csapatba vétel beleegyezéssel:** az elfogadott jelentkező és a korábbi tag is meghívót kap.
- [x] **Megerősítő és jelszó-visszaállító levél:** a link bármelyik eszközön működik. Korábban hibát adott annak, aki gépen regisztrált, de telefonon nyitotta meg a levelet.
- [x] **Regisztráció:** foglalt e-mail-cím jelzése, magyar hibaüzenetek, profilkép nélkül. (A 18 éves korhatár december 11-én kikerült.)
- [x] **Fióktörlés:** a korábbi képek, a visszajelzések és a függő meghívók is törlődnek.
- [x] **Levelek:** napi keret fiókonként; új meghívó levél, szövegként is linkkel; a vendég nem látja a csapat címeit.
- [x] **Next.js 16.5.1** és a többi csomag, biztonsági fejlécek.
- [x] **GitHub Actions:** minden pusholás után típusellenőrzés, tesztek és build.
- [x] **Próba egy paranccsal:** `node scripts/check-flows.mjs https://test.matrozkereso.com`. Ideiglenes fiókokkal végigmegy a jelentkezés, a csapat és a fióktörlés lépésein, majd takarít.
- [x] **Egyetlen SQL fájl** adatbázisonként: `node scripts/build-rollout-sql.mjs eles` vagy `teszt`. Az éles csomag egy ideiglenes adatbázison, az éles november végi állapotából indulva hibátlanul lefutott.
- [x] **Apróságok:** a versenynaptár „$undefined” rendezői, a mobilon levágott menüpont.
- [x] **Sötét mód és telefonos elrendezés:** a régebbi oldalakon sötétben olvashatatlan volt a szöveg, keskeny telefonon több gomb levágódott.
- [x] **Gyorsabb válaszok:** a szerverkód Frankfurtban fut, az adatbázis közelében (`vercel.json`). A Csapataim 2,6 helyett 0,6 másodperc alatt tölt be.
- [x] **Végigkattintva** telefonos méretben, három új fiókkal: regisztráció, hajó, események, meghívó link, válasz, hirdetés, jelentkezés, beállítások, kilépés, fióktörlés. 40 lépés, hiba nélkül.

**Kész a vezérlőpulton (december 10.):**

- [x] Éles: a [team-invitation-grants-migration.sql](supabase/migrations/team-invitation-grants-migration.sql). Mást az élesen nem módosítottunk.
- [x] Teszt: a `teszt-csomag.sql`, a Site URL perjel nélkül, a két levélsablon és a kötelező e-mail-megerősítés.

Az [access-rules-migration.sql](supabase/migrations/access-rules-migration.sql) és a [scripts/check-flows.mjs](scripts/check-flows.mjs) a kiadásig csak helyben volt, mert a repó nyilvános. December 11-én az éles adatbázis is megkapta a szabályokat, azóta a repóban vannak.

### 4.2 A próbaüzemhez kell

Minden pont kész és kint van (december 10.), kivéve az utólag felvett hajótörlést. A látványterv: „Próbaüzem funkciói” vászon a claude.ai-on, csak a te fiókodból nyílik meg.

- [x] **E-mail a csapatnak.**
  - Esti összefoglaló: új, változott és elmaradó események, és ami még válaszra vár. Naponta legfeljebb egy, csak ha van újdonság.
  - Azonnali levél, ha egy 3 napon belüli esemény új, változik vagy elmarad.
  - Emlékeztető a nem válaszolóknak 7 és 2 nappal az esemény előtt.
  - Válasz a levélből, belépés nélkül. A választ a megnyíló oldal menti, hogy egy levélszűrő ne válaszolhasson a tag helyett.
  - Kikapcsolható a profilban, a levél aljáról és a levelező leiratkozás gombjával.
- [x] **Meghívó link a csapatnak:** 30 napig él, kikapcsolható, a belépőt a kapitány hagyja jóvá. A kapitány levelet kap a kérésekről. E-mailben egyszerre több cím is megadható.
- [x] **Találkozó időpontja** az eseményen, nem kötelező mezőként.
- [x] **Csapataim, gyors javítások:** lemondás a sorban, egységes feliratok, visszavonható visszajelzés, az értesítésből link az eseményhez, térképlink, mobilon feljebb a tagok.
- [x] **Súgó** a mostani gombnevekkel, a csapatokról, eseményekről, meghívókról és levelekről.
- [x] **Napi jelentés az üzemeltetőnek:** ha volt hiba vagy visszajelzés, este egy levél megy róla a matrozkereso@gmail.com címre.
- [x] **Napi mentés** a Supabase zárt „mentesek” tárolójába, 14 napig. Visszaállítás: `node scripts/restore-backup.mjs`. Véletlen törlés ellen véd, a teljes projekt elvesztése ellen nem.
- [x] **Visszajelzés** a felhasználói menüben, az élesen is, bejelentkezett felhasználóknak.
- [x] **Levél a kapitánynak a lemondásokról.** 3 napon belüli eseménynél azonnal, a többi az esti levélben. Akkor is megy, ha valaki a lemondása után mégis jön.
- [x] **Hajó törlése fióktörlés nélkül** (december 22., **élesen kint**: a migráció az éles DB-n, utána `main` = ad5c6e7, a gomb áthelyezése 1617e58).
  - **Döntés:** elrejtés (`is_deleted`), nem végleges törlés; megerősítés a hajó nevének begépelésével.
  - **Felület:** a hajó szerkesztő ablakának alján „Hajó törlése” (a Hajóm főoldaláról került ide, december 22.). Az ablak felsorolja a csapatot, a közelgő eseményeket, az aktív hirdetéseket és a jelentkezéseket ([delete-boat-dialog.tsx](components/skipper-dashboard/delete-boat-dialog.tsx)).
  - **Szerver:** [app/api/boats/delete/route.ts](app/api/boats/delete/route.ts) és [owner-delete-boat-migration.sql](supabase/migrations/owner-delete-boat-migration.sql). A csapat a meglévő elmaradás-értesítést kapja (csengő, levél, push), a jelentkezők levelet; a linkek, meghívók és kérések megszűnnek; a fiók matróz lesz, a szint marad.
  - **Visszaállítás:** az admin oldalon a törölt hajónál „Visszaállítás”. A lezárt hirdetések lezárva maradnak; ha a kapitány közben új hajót vett fel, nem lehet. A múltbeli események és a hajókép ezért rejtve megmaradnak, a fióktörlésig; ez bekerült az adatkezelési tájékoztatóba.
  - **Egy élő hajó fiókonként:** a `boats_one_live_per_user_idx` váltja az éles `boats_user_id_unique` szabályt, amely az elrejtett hajót is számolta volna.
  - **iPhone-javítás** (december 22., élesen, `main` = ba42b5e): a megerősítő ablak mezője a billentyűzet alá került; most az ablak feljebb csúszik, amíg a billentyűzet nyitva van (`DialogContent liftAboveKeyboard`, [use-keyboard-lift.ts](components/use-keyboard-lift.ts); csak `translate`, a görgető tartóhoz nem nyúl). iPhone-on kipróbálva, rendben.
  - Ellenőrizve a teszt DB-n ideiglenes kapitánnyal, taggal és jelentkezőkkel: törlés, levelek, visszaállítás, új hajó, fióktörlés; 360/390/430/1440 px, világosan és sötéten (Letöltések › hajo-torles-kepek). Az appban és az admin gombja kézzel még nincs kipróbálva.
- [x] **Apróságok:** mentés után az értesítő sáv telefonon nem takarja a következő ablak gombjait; a nyitóoldal pontosan írja, mi kell a regisztrációhoz.

**A teszten nincs időzített futás** (a Vercel csak az élesen indítja). Az esti levelet ott így lehet kipróbálni: `node scripts/run-daily-job.mjs https://test.matrozkereso.com`. Valódi leveleket küld a tesztcsapatoknak.

### 4.3 A nyílt induláshoz kell

Minden pont elkészült december 10-én, a funkciók kint vannak a teszten. Az első kettő látványterve: „Hirdetés oldala és szerkesztése” vászon a claude.ai-on.

- [x] **A hirdetés saját oldala és „Megosztás” gomb.** Minden hirdetésnek saját linkje, címe és megosztási képe van. Jelentkezni belépés előtt is el lehet kezdeni; a szöveg akkor is elmegy, ha a megerősítő levelet másik eszközön nyitják meg. A Szabad helyek kártyái is ide visznek.
- [x] **Hirdetés szerkesztése.** Az eseményhez tartozó hirdetés követi az eseményt: új napnál vagy helyszínnél átíródik, törölt eseménynél lezárul. A jelentkezők levelet kapnak, és onnan egy gombbal visszaléphetnek.
- [x] **Google:** a vendég kezdőlapot és a Szabad helyek első lapját a szerver rajzolja ki, így JavaScript nélkül és a keresőknek is látszik a szöveg és a hirdetések. Mindkettőnek saját lapcíme van, a hirdetések óránként bekerülnek a sitemapbe. A Search Console beállítása a kiadás után jön (6.5).
- [x] **Admin:** új bejelentésnél azonnal levél megy az üzemeltetőnek (alapból a matrozkereso@gmail.com címre, `OPERATOR_REPORT_TO` felülírja), a linkje egyből a Bejelentésekhez visz; az esti jelentés felsorolja az elbírálatlanokat. A Statisztikák oldalon a próbaüzem két mércéje (belépés a meghívó után, válasz az eseményre) a céllal, alatta a forgalom, az esti futás, a hibák és a legutóbbi visszajelzések.
- [x] **Telefonra tehető** ikonnal, mint egy alkalmazás. A Súgó leírja, hogyan; iPhone-on az alkalmazásban egyszer újra be kell lépni.
- [x] **Versenynaptár:** alapból csak a nagyhajós versenyek látszanak, a kishajós és ifjúsági versenyek egy kapcsolóval jönnek elő; a keresés mindet nézi. 2027-re ez 105 és 71 verseny.
- [x] **Kampányszövegek:** a „Kampányszövegek” dokumentum a claude.ai-on, csak a te fiókodból nyílik meg. Benne van, mikor melyik szöveg megy; a próbacsapatok kapitányainak szóló kérés, részletek, emlékeztető és záró kérdések; egy rövid útmutató kapitányoknak a csapatnak szóló üzenettel; öt Facebook-poszt; a levél a kluboknak és kikötőknek.

### 4.5 Belépés Google-lel és Facebookkal

A látványterv: „Belépés Google-lel és Facebookkal” vászon a claude.ai-on. Élesre először csak a Google megy, a Facebook utána.

- [x] Kód a teszten (december 11.): gombok a belépő és a regisztráló ablakban, visszatérés (`/auth/callback`), profil kiegészítése (`/profil-kiegeszitese`, a szerver is ellenőrzi), a kapu, amely a kiegészítésig visszaterel, jelszó beállítása a Profilom oldalon, és az adatkezelési tájékoztató új bekezdése. Melyik gomb látszik: [lib/social-login.ts](lib/social-login.ts).
- [x] Google Cloud (december 11.): „Matrozkereso” projekt a matrozkereso@gmail.com fiókban, „Matrózkereső” alkalmazás élesítve (In production; logó nélkül és alap adatokkal nem kell Google-ellenőrzés), OAuth-kliens a két Supabase-projekt `/auth/v1/callback` címével.
- [x] Supabase teszt: a Google szolgáltató bekapcsolva; Redirect URLs: `http://localhost:3000/**` (a tesztoldal saját címét a Supabase enélkül is elfogadja).
- [x] Próba valódi Google-fiókkal a teszten (december 11.): a meglévő jelszavas fiókhoz kapcsolódott, és új fiókkal is sikerült a regisztráció.
- [x] Élesen (december 11., 15:50, `main` = 23618ef): a Google szolgáltató az éles Supabase-ben (ugyanaz a Google-kliens és titkos kulcs, mint a teszten), a kódban élesen a Google bekapcsolva, a Facebook nem. A két jogi oldal „Hatályos” dátuma a mai maradt.
- [ ] Facebook (Meta for Developers, **te**): alkalmazás a saját Facebook-profilodhoz, adatvédelmi cím és a fióktörlés leírása (`/adatkezelesi-tajekoztato#adatok-torlese`), élesítés a Metánál. Utána ugyanez, mint a Google-nél.
  - December 13.: a meglévő „Matrózkereső” alkalmazásban (2255900992031080) nincs a sima „Facebook-belépés” használati eset, csak a posztolás és a „Facebook Login for Business”.
  - December 14.: létrejött a második „Matrózkereső” alkalmazás csak a belépéshez (1930564921696352): `public_profile` és `email`, a két Supabase `/auth/v1/callback` címe, adatvédelmi, ÁSZF- és adattörlési link, kategória, ikon. **Nincs közzétéve, mert a Meta üzleti ellenőrzést kér** mindkét jogosultsághoz (mellé adatkezelési kérdéseket); a „Publish” gomb addig szürke. **Döntés (december 14.): elhalasztva.** A Google és az e-mail elég; ha a próbacsapatok hiányolják a Facebookot, innen folytatjuk: üzleti ellenőrzés egyéni vállalkozóként (üzleti portfólió és igazoló iratok; utána még App Review is jöhet). A Supabase-ben a Facebook nincs bekapcsolva, az éles oldalon csak a Google látszik.
  - December 14.: ha a Facebook nem ad e-mail-címet, a visszatérő oldal már azt is megmondja, mit tegyen a felhasználó (egyelőre a teszten). Élesítés előtt az adatkezelési tájékoztatóba érdemes beírni, hogy a szolgáltatótól a fiók azonosítóját is megkapjuk.
- [x] Google márka (december 13.): név, logó, kezdőlap, adatvédelmi és ÁSZF-link, `matrozkereso.com` engedélyezett domain mentve.
- [x] Google márkaellenőrzés (december 13.): sikerült.
- [x] „Publish branding” (december 13.): a Google belépőablaka a „Matrózkereső” nevet és a logót mutathatja.
- A Google ablakában eleinte a Supabase címe (…supabase.co) látszhat a Matrózkereső neve helyett. Megoldás: a Google márkaellenőrzése, vagy saját belépési cím (fizetős Supabase-kiegészítő).

### 4.6 A Szabad helyek átalakítása (kész, élesen december 15.)

**Döntés (december 15.): az „A irány · Rendezett lista”. Mind az öt lépés élesen van (december 15., `main` = 253ce0b).** Látványterv, kidolgozás, szabályok és szövegek: [„Szabad helyek újratervezése” vászon](https://claude.ai/artifact/RkyMtJ7HHEfkDBW1LC11Zz). A december 14-i felmérés szerint telefonon az első képernyőn egy hirdetés sem látszott (a szűrőpanel 510 px), a kártya nagy volt, de keveset mondott (nyers dátum, nincs hajótípus, „Részletek” és „Jelentkezés” kettőse), és a belépett matróz nem kapott szint szerinti segítséget.

**Mi változik:** kép helyett sűrű sorok (kis kép, esemény, „máj. 8., szombat”, hajó és típus, posztok, szint), az egész sor egy link; telefonon kereső és „Szűrők” gomb egy sorban, alulról nyíló szűrőpanel; „Egész szezonra” és hónapok szerinti csoportok; belépve elöl a szinthez illő hirdetések; gépen szűrőoszlop, 2560 px-en három oszlop. Adatbázis-változás nem kell, a lekérdezés bővül (hajótípus, kikötő, darabszámok, két lépcső a szinthez).

**Lépések** (mindegyik új session; a bemásolható promptok és a kockázatok a felmérés mappájában vannak a gépen: Letöltések › bongeszes-felmeres › megvalositasi-terv.md, az ellenőrző képek ugyanott):

- [x] 1. Adatréteg: új mezők, keresés típusra és kikötőre, posztszűrő a „Bármit, segítek” hirdetéssel, közös dátumforma, darabszámok (Sonnet, M). Kész december 15-én a `test` ágon: `loadCommitmentCounts` a három csík darabszámához (a felület még nem használja), a `level=halado` mostantól „legfeljebb haladó”, a dátum „máj. 9., szombat” alakú a listán és a kezdőlapon is.
- [x] 2. Az új listasor és a hirdetésfeladás előnézete (Sonnet, M). Kész december 15-én a `test` ágon: `components/browse/listing-row.tsx` (72 px kép, egy jelölés, az egész sor egy link), a Szabad helyek és a feladás előnézete ezt használja; a rács egyelőre marad (1 / 2 / 3 oszlop). Ellenőrizve 360/390/430 képponton, világosan és sötéten.
- [x] 3. Az oldal: rögzített kereső, szűrőpanel, csoportok, állapotok, szélességek (Opus, L). Kész december 15-én a `test` ágon: telefonon cím és darabszám, a fejléc alatt maradó kereső és „Szűrők · N” gomb, csíkok darabszámmal, alulról nyíló szűrőpanel (lehúzás, ×, háttér, Esc, a fókusz visszatér); gépen szűrőoszlop, 1 / 2 / 3 oszlop (1024 / 1280 / 1800 px-től, 1640 px tartalom); „Egész szezonra” és hónapcsoportok, „Legújabb” rendezésnél „Ma / Tegnap / 3 napja”; töltő-váz csak szűrőváltáskor, „További hirdetések (még N)”, hiba + Újra, üres szűrővel lazító gombok darabszámmal, üres és kevés hirdetés, kapitány megjegyzése. A lekérdezés elöl hozza a szezonos hirdetéseket, így a csoport a lapokon át is elöl marad. Ellenőrizve a helyi szerveren a felmérés bemutatóadatával (0, 3, 12, 33 hirdetés; vendég, kezdő, kapitány) 360/390/430 és 1024/1440/2327 (2560 110%) képponton, világosan és sötéten, a panel bezárása érintéssel; a bemutatóadat utána törölve.
- [x] 4. Szint szerinti sorrend a belépett matróznak (Opus, M). Kész december 15-én a `test` ágon (0510619): a belépett kezdő és haladó matróz két szakaszt kap, ha van hozzá nem illő hirdetés: „Neked illik · N” és „Tapasztaltabb legénységet keresnek · N” („Jelentkezhetsz, a kapitány dönt.”), mindkettőben a szezon- és hónapcsoportokkal; a nem illők címkéje „Haladóknak” (profi hirdetésnél „Profiknak”). Két lépcsős lekérdezés, a lapozás és a darabszám a kettőn átível. Vendégnél, kapitánynál (van hajója), profinál és szint nélkül nincs változás; a szerver első lapja vendégként készül, belépve csendben frissül. „Csak nekem illők” kapcsoló és szint-sáv: kezdőnél mindig (?level=kezdo), haladónál csak ha van profi hirdetés (?level=halado). A megjegyzett találatok kulcsában a szint is benne van. Ellenőrizve a teszten a felmérés bemutatóadatával (kezdő és haladó próbafiók, a haladóhoz ideiglenesen profira állított hirdetéssel) 360/390/430 és 1440/2327 (2560 110%) képponton, világosan és sötéten; a képek: Letöltések › bongeszes-felmeres › kepek-szint; a bemutatóadat utána törölve.
- [x] 5. Visszalépés-kiemelés, akadálymentesség, ellenőrzés előtte–utána képekkel (Sonnet, M). Kész december 15-én a `test` ágon: a hirdetésről visszalépve a megnyitott sor 2 mp-ig 2 px-es brand-ink keretet kap, és rá kerül a fókusz (csak ha a találatok a memóriából jöttek; csökkentett mozgásnál is, animáció nélkül); a szint-kapcsoló érintési felülete 40 px, a szűrőpanel `aria-modal`-t kapott. A többi (h1/h2/h3, ul/li, aria-live darabszám, aria-pressed csíkok, magyar képernyőolvasó-szöveg a soron, látható fókusz) már megvolt. Ellenőrizve a teszten élő bemutatóadattal: 360/390/430 világosan és sötéten, 1024/1440/2560 (110%); az „utána” képek: Letöltések › bongeszes-felmeres › utana (+ utana-extra). A „barnás cím” a Kereked Kupa soron nem valódi: a számított szín minden sorban ugyanaz, a teljes méretű kép sötét; a kicsinyített képen csak a betűszél színeződik.
- [x] „Szólunk, ha lesz szabad hely” értesítés (adatbázis-változással; Opus, L). December 15-én élesen.
  - [x] Elkészült a `test` ágon (december 15., 21e225b): üres és kevés (1–5) találatnál „Szólj, ha lesz ilyen hely”; a panel felsorolja a feltételt (posztok a szűrőből, a „Bármit, segítek” mindig illik; mire szól; a szint a profilból, küldéskor számolva), „Legfeljebb heti egy összefoglaló”, „Kérem az értesítést”. Vendégnél a regisztráció után magától létrejön (a fiók és a böngésző is megőrzi). Az esti futás a csapatok összefoglalói után, a napi keret maradékából küld: egy embernek hetente legfeljebb egy levél, a saját, a megpályázott és a saját csapata hajójának hirdetése nélkül. Leiratkozás egy kattintással a levélből (List-Unsubscribe), a levél „Értesítések beállítása” oldalán és a Profilom › Levelek alatt (ott egyenként leállíthatók); fióktörléskor a profillal együtt törlődnek. Fiókonként legfeljebb 5 feliratkozás. Az adatkezelési tájékoztató kiegészítve (hatályos 2026.12.15.).
  - [x] [listing-alerts-migration.sql](supabase/migrations/listing-alerts-migration.sql) a teszt DB-n (december 15.; RLS: a saját sorait látja és törli, felvenni csak a szerver tud; névtelenül olvasni és írni sem lehet).
  - [x] Levélpróba a teszten, csak a saját (icloud-os) címre: `node scripts/run-daily-job.mjs https://test.matrozkereso.com --csak-szabad-hely <cím>` (csak ez a lépés fut, csak erre a címre megy, a küldés ideje nem íródik át). Felület a bemutatóadattal 360/390/430 és 1440 képponton, világosan és sötéten; képek: Letöltések › bongeszes-felmeres › kepek-ertesites (szkript: ertesites-kepek.mjs); a bemutatóadat és a próba-feliratkozások utána törölve.
  - [x] Élesen (december 15., jóváhagyással): a migráció az éles DB-n (RLS be, 2 szabály, 0 sor), utána a kód kiadva (`main` = d405c6b, gyors előreléptetés). Élesen ellenőrizve: a tájékoztató hatálya 2026.12.15., az API belépés nélkül 401, a hibás leiratkozási link 404, üres találatnál megjelenik a „Szólj, ha lesz ilyen hely”. Élesen valódi feliratkozással és levéllel még nem próbáltuk; az első valódi levél a következő esti futáskor mehet ki.

### 4.7 Felhasználó bejelentése és letiltása (kész, élesen december 15.)

**Döntés (december 15.): az ajánlott változat.** A letiltás kölcsönös, az admin tiltása a meglévő „törlés” (letiltás és elrejtés, visszaállítható), a szövegeket jóváhagytad.

- [x] Elkészült a `test` ágon (december 15.):
  - **Bejelentés és letiltás egy ablakban.** Okkal, megjegyzéssel, „Le is tiltom” jelölővel, vagy „Csak letiltom”. Négy helyről érhető el:
    - a jelentkezőkártyán;
    - a csapattag adatlapján;
    - a hirdetés oldalán: „Kapitány bejelentése vagy letiltása”;
    - a Csapataim oldalon: „Kapitány bejelentése”.
  - **A letiltás hatása:**
    - a két fél belépve nem látja egymás hirdetéseit: Szabad helyek, kezdőlap, értesítések, és a szabad hely levelekben sem;
    - nem jelentkezhetnek egymás hirdetésére („Erre a hirdetésre nem jelentkezhetsz.”);
    - a letiltott függő jelentkezése csendben elutasított lesz, és tiltás alatt nem kerül vissza;
    - a csapattagság marad.
  - **Feloldás:** Profilom › Letiltott felhasználók. Senki nem kap értesítést.
  - **Admin › Bejelentések › Felhasználók bejelentései:**
    - „Érvényes”, „Érvényes, letiltom” (megerősítéssel; a rá váró többi bejelentés is lezárul) és „Érvénytelen”;
    - a Felhasználók között a törlés neve mostantól „Letiltás”.
  - **Levelek és őrzés:**
    - minden új bejelentésről levél az üzemeltetőnek, az esti jelentés és a Statisztikák is számolja;
    - az elbírált bejelentés egy év után törlődik az esti futásban;
    - mindkét tábla bekerült a napi mentésbe; a szabad hely értesítések táblája eddig kimaradt, most az is bekerült.
  - **Jogi szövegek:** ÁSZF 8. pont és adatkezelési tájékoztató kiegészítve, mindkettő hatályos 2026.12.15.
- [x] [user-reports-blocks-migration.sql](supabase/migrations/user-reports-blocks-migration.sql) a teszt DB-n (december 15.):
  - névtelenül és belépve sem írható közvetlenül (csak a szerver ír);
  - a letiltó a saját letiltásait látja, a letiltott semmit;
  - a bejelentő a saját bejelentését látja, a bejelentett nem;
  - 19 adatbázis-ellenőrzés rendben (szkript: Letöltések › bongeszes-felmeres › blokk-proba.mjs).
- [x] Felület a bemutatóadattal a teszten, 360/390/430 és 1440 képponton, világosan és sötéten:
  - képek: Letöltések › bongeszes-felmeres › kepek-tiltas (szkript: tiltas-kepek.mjs);
  - a teljes út végigpróbálva: bejelentés, letiltás, elutasított jelentkezés, eltűnő hirdetések, feloldás, admin döntés;
  - a próbaadat utána törölve.
- [x] Élesen (december 15., jóváhagyással):
  - a migráció az éles DB-n: mindkét táblán RLS és szabály, az ads-elrejtő szabály és a jelentkezés-trigger aktív;
  - utána a kód kiadva (`main` = f1e695b, gyors előreléptetés);
  - élesen ellenőrizve: az ÁSZF és a tájékoztató hatálya 2026.12.15., az új szövegek kint vannak, a három új végpont belépés nélkül 401;
  - valódi bejelentéssel és letiltással élesen még nem próbáltuk (a füstteszt, 6.3, kiegészíthető vele).

### 4.8 Mobilalkalmazás (iPhone és Android, a próbaüzemre)

**Döntés (december 17.):**
- **Határidő:** az app a februári próbaüzemre kint legyen.
- **Fiókok:** Google Play-magánfiók és Apple-fiók egyéni fejlesztőként.
- **Mac nincs:** az iPhone-os változatot a GitHub macOS-gépe építi. A repó nyilvános, ezért ez ingyenes. Innen kerül a TestFlightra és az App Store-ba.

**Felépítés:**
- **Capacitor:** az app a www.matrozkereso.com oldalt nyitja meg, saját ablakban, böngészősáv nélkül. Minden új funkció egyszerre kerül a webre és az appba, és a bolti frissítés csak a telefonos részek változásakor kell.
- **Tesztépítés:** a `test.matrozkereso.com` oldalt nyitja. Csak a belső tesztelők kapják meg.
- **Az Apple elutasítási kockázata (4.2-es pont):** az Apple elutasíthatja a puszta weboldal-csomagolást. Ezért az app sajátos telefonos funkciókat kap (push-értesítés, a telefon megosztó ablaka, Apple-belépés, hálózat nélküli képernyő, visszalépés). Az ütemtervben két hét tartalék van egy esetleges második körre.
- **Alsó menüsor telefonon (december 18., élesen december 19., `main` = 5e007cc):** 640 px alatt a fő menü alul van, ikonnal és felirattal, a fejlécben csak a logó és a csengő marad; a böngészőben és az appban is. Szerepenként fix gombszám: kijelentkezve 3 (Kezdőlap, Szabad helyek, Belépés), matróz 4 (+ Csapataim csapat nélkül is, + Profilom), kapitány 5 (+ Hajóm; „Helyek” rövid felirattal). A Profilom a profilmenüt nyitja alulról. Gépen minden marad. Kód: `components/mobile-tab-bar.tsx`; az alsó elemek helyét a `--bottom-inset` változó adja (`app/globals.css`).
- **Ami a boltokhoz már megvan:** fióktörlés az appon belül, bejelentés, letiltás és moderálás (az Apple ezeket a felhasználói tartalmat kezelő appoktól megköveteli), valamint az ÁSZF és az adatkezelési tájékoztató.

**Menetrend** (mindegyik lépés új session; a modell és a méret zárójelben):

| Mikor | Lépés | Ki |
|---|---|---|
| dec. 17–22. | 0. Fiókok: Apple Developer egyéniként (99 USD/év; azonosítás az Apple Developer appban, az ünnepek előtt napokig is tarthat), Google Play-magánfiók (25 USD; személyazonosítás, néhány nap). Az Apple a saját Apple ID-ddal (december 17.: befizetve; december 18.: **visszaigazolva**, egyéni tag, Team ID `M2R23KAMZ2`; a matrozkereso@gmail.com később társként vehető fel az App Store Connectbe), a Google Play a saját Google-fiókoddal (december 17.: elkészült; december 22-én derült ki, hogy nem a matrozkereso@gmail.com-on van, és a fiókigazolások még hiányoznak). Firebase-projekt ugyanebben a Google-fiókban (a push-értesítéshez; Claude a Chrome-odban is beállíthatja). | **te**, kb. 1 óra |
| dec. 18–23. | 1. Alap (Opus, L): Capacitor-projekt a repóban; ikon és nyitókép a logóból; telefonos szélek (notch, alsó sáv); a fejléc színe világos és sötét módban; Android vissza gomb; külső linkek a böngészőben; hálózat nélküli képernyő. A webes oldal felismeri az appot, és ott elrejti a „Telefonra tehető” tippet. Androidos építés és próba emulátoron. **December 17.: kész a `test` ágon** (`mobile/`, leírás: [mobile/README.md](mobile/README.md)); a két androidos változat (éles, teszt) lefordul. Az appban a Google-belépés a 2. lépésig rejtve. December 18.: **próba emulátoron rendben** (Android 17, Pixel 7, teszt változat): nyitókép, fejléc a felső sáv alatt világosan és sötéten, alsó lapok a gesztussáv fölött, vissza gomb (billentyűzet → ablak → előző oldal → háttérbe), külső link a Chrome-ban, hálózat nélküli lap és magától visszatöltés. Az éles változat csak akkor teljes, ha a webes rész a `main`-re is kikerül. | Claude |
| dec. 23–27. | Az Apple ünnepi szünete (ilyenkor általában nincs átnézés). Ha az Apple-fiók addigra megvan: iOS-építés GitHub Actionsben, első TestFlight-változat az iPhone-odra. **December 18.: kész**: két app az App Store Connectben (Matrózkereső és Matrózkereső Teszt), API-kulcs a GitHubon, az építés a GitHub macOS-gépén lefut, és a teszt app feltöltve a TestFlightra ([.github/workflows/ios.yml](.github/workflows/ios.yml)). **Próba iPhone-on rendben** (1.0 (3.1)): fejléc az óra és a notch alatt, alsó sáv, sötét mód, hálózat nélküli lap és magától visszatöltés. A javításhoz a weboldal a szerverről küldi a `viewport-fit=cover`-t; ez a webes rész is csak a `main`-re kiadással kerül az élesre. | Claude, te próbálod |
| dec. 28. – jan. 3. | 2. Belépés az appban (Opus, L): a matrozkereso.com linkjei (megerősítő és jelszó-visszaállító levél, meghívó link, hirdetés) az appban nyílnak meg (Universal Links, App Links). A Google-belépés natív ablakban történik, mert a Google a beágyazott böngészőben tiltja. Apple-belépés csak iPhone-on, natívan. A levelek az Apple rejtett címeire is kimenjenek: a küldő domaint fel kell venni az Apple levéltovábbítójába. A Supabase-ben (teszt, majd éles) és a Google Cloudban új azonosítók kellenek. **December 19.: a kód kész a `test` ágon** (8e5e970; leírás: [mobile/README.md](mobile/README.md)), az iOS-építés lefutott (a Sign in with Apple és a linkek jogosultságát az Apple elfogadta), Androidon a teszt domain igazolva, a link hidegen és futó appba is az appban nyílik meg. December 19.: a Google Cloud-kliensek és mindkét Supabase beállítva, próba emulátoron és TestFlighton rendben, **élesen kint** (main = 5e007cc, vele az alsó menüsor, a betöltési vázak és a versenynaptár is); az éles app az emulátoron a www-t igazolta. Hátra: az Apple levéltovábbítója (te), a Play aláíró kulcsának ujjlenyomata a Play-feltöltéskor. **Az Apple-belépés visszavonása fióktörléskor** (az App Store szabálya; december 21., a `test` ágon, 48b4064): a Swift-bővítmény az `authorizationCode`-ot és a csomagazonosítót is visszaadja, a lap elküldi az `/api/auth/apple-token` végpontnak, a szerver refresh tokenre váltja (csak akkor menti, ha az Apple válaszában ugyanaz a fiók és app van, mint aki belépett), és az `apple_signin_tokens` táblába teszi. A fióktörlés (`/api/account/delete`, a webről is) a fiók törlése előtt visszavonja az Apple-nél; ha nem sikerül, naplóz és töröl. A korábban Apple-lel belépett fiókok tokenje a következő Apple-belépéskor pótlódik. Kód: [lib/apple-signin.ts](lib/apple-signin.ts) (tesztek: 10), [app/api/auth/apple-token/route.ts](app/api/auth/apple-token/route.ts). [apple-signin-tokens-migration.sql](supabase/migrations/apple-signin-tokens-migration.sql) (49. sor a migration-status.sql-ben): **a teszt DB-n lefutott** (RLS be, szabály nincs, az anon és a belépett felhasználó nem éri el). **Kulcsok:** primary App ID-nként külön kell. Teszt: „Matrozkereso Teszt SIWA” (`ALH22GMAD2`), a Vercel Preview-ban az `APPLE_SIWA_KEY_ID` és az `APPLE_SIWA_KEY_P8` is beállítva. Az éles App ID-n (com.matrozkereso.app) a Sign in with Apple és a push nem volt bekapcsolva, mert az éles iOS-változat addig sosem épült; **december 21-én az első éles építés lefutott** (11. futás, `test` ág, `eles`), az automatikus aláírás bekapcsolta mindkettőt (és a linkeket). Éles: „Matrozkereso SIWA” (`K88ZZ24C7L`), mindkét változó a Vercel Productionben. **Próba a TestFlight teszt appjával rendben** (10-es build): belépés Apple-lel → a sor a táblában (az Apple-fiók és az app egyezett) → fióktörlés → a sor és a fiók törölve, visszavonási hiba nincs a naplóban, az app eltűnt az Apple ID „Sign in with Apple” listájából. (Az első belépési kísérletnél az Apple saját ablaka „Sign-Up Not Completed” hibát adott, kicsit később magától ment; ez Apple-oldali volt, a kérés nem változott.) **Élesen kint** (jóváhagyással): a migráció az éles DB-n (RLS be, szabály nincs, kliensjog nincs), a kód kiadva (`main` = 2eec885; az `/api/auth/apple-token` 401, a főoldal 200, a health ok). A régebbi appal Apple-lel belépett éles fiókoknak addig nincs tokenje, amíg az új appal újra be nem lépnek; az éles app a 11. buildtől küldi a kódot. | Claude, te a jóváhagyások |
| jan. 4–10. | 3. Push-értesítés (Opus, L): Firebase mindkét telefonra (iPhone-hoz az Apple push-kulcsával). Migráció: eszközazonosítók táblája, előbb a teszten, élesen jóváhagyással. Mikor megy értesítés: új jelentkező (kapitány), elfogadás vagy elutasítás (matróz), 3 napon belüli esemény változása vagy elmaradása, meghívó, válaszra váró esemény emlékeztetője. Ugyanazok a szabályok, mint a leveleknél, és a levéllel együtt sem megy kétszer. Kikapcsolható a Profilom › Értesítések alatt. Az engedélyt nem induláskor kérjük, hanem az első jelentkezés vagy csapatba lépés után. **December 19.: előrehozva, a kód kész a `test` ágon** (fceb4d9). Firebase-projekt `matrozkereso` a meglévő Google Cloud-projekten (matrozkereso@gmail.com), négy app (Android és iPhone, éles és teszt), a Cloud Messaging API be van kapcsolva, Analytics nélkül. [push-notifications-migration.sql](supabase/migrations/push-notifications-migration.sql) (48. sor a migration-status.sql-ben): `push_devices` (RLS: a saját sorát látja és törli, írni csak a szerver ír), `push_log` (egy kulcs egy embernek egyszer), `email_preferences.push`; **a teszt DB-n lefutott**, a jogosultságok kipróbálva. Küldés: [lib/push.ts](lib/push.ts) (Firebase HTTP v1, a `FIREBASE_SERVICE_ACCOUNT` kulccsal), szövegek: [lib/push-messages.ts](lib/push-messages.ts); kliens: [lib/push-client.ts](lib/push-client.ts), [components/push-bridge.tsx](components/push-bridge.tsx). A Profilom „Levelek” része „Értesítések” lett, benne az „Értesítés a telefonra” kapcsoló (az appban, vagy ha van belépett telefon). Próba: Android-emulátoron a jelentkezés után feljön az engedélykérő, a telefon bekerül a táblába; az iOS-építés (1.0 (8.1)) lefutott és feltöltve. A kulcsok december 19-én beállítva (Vercel Preview: `FIREBASE_SERVICE_ACCOUNT`; a .p8 mindkét iPhone-os apphoz a Firebase-ben; 2SV a fiókon). **Kézbesítés emulátoron rendben** (világos és sötét mód): elfogadás → értesítés, koppintásra a kezdőlap; csapattagnak a 3 napon belüli változás → Csapataim; nyitott appban a felső sáv → a hirdetés; kikapcsolva nem jön (a levél igen); kijelentkezéskor a telefon kikerül a táblából. Közben pótolva (8773295): az elfogadott jelentkező (nem csapattag) a hirdetés levele mellé pusht is kap a 3 napon belüli változásról vagy elmaradásról. **December 20.: iPhone-próba rendben** (TestFlight 8.1, háttérben és nyitott appban; a Firebase-ben a .p8 a Production helyre is kellett). **Az éles migráció lefutott** (jóváhagyással; ellenőrizve: mindkét tábla és az `email_preferences.push` megvan, RLS be, a `push_log`-on kliensjog nincs). A `FIREBASE_SERVICE_ACCOUNT` a Vercel Productionben is beállítva, és **december 20-án élesen kint** (main = 323f8bb; a `/api/push/devices` 401-et ad, a health ok). Hátra: az első éles push kipróbálása valódi telefonnal (az éles app TestFlight-változata, `eles` változat), és az iOS-es lehúzásos pörgettyű próbája iPhone-on. | Claude, te az iPhone-próba |
| jan. 8–12. | 4. Telefonos csiszolás (Sonnet, M): a telefon megosztó ablaka a hirdetésnél és a meghívónál; értesítésről a megfelelő oldalra; frissítés lehúzással; ellenőrzés 360/390/430 képponton, világosan és sötéten, az appban. **December 20.: kész, és élesen kint** (main = 5f1ccdf, migráció nem kellett; a Vercel lefutott, a főoldal 200, a `/api/push/devices` POST 401, a health ok; a lehúzásos frissítés már korábban kint van). **Megosztás:** `@capacitor/share` a `mobile/` csomagban, [lib/native-share.ts](lib/native-share.ts): az appban a bővítmény (Androidon a webnézet nem ismeri a `navigator.share`-t, emulátoron megerősítve), böngészőben marad a `navigator.share` (érintőképernyőn), végül a link másolása; a megosztó bezárása nem hiba, a régebbi appban (bővítmény nélkül) a régi út működik. Két helyen él: a hirdetés megosztása ([share.tsx](components/listing/share.tsx), a Hirdetések fül is) és a csapatmeghívó ([invite-dialog.tsx](components/skipper-dashboard/invite-dialog.tsx)). **Értesítésre koppintás emulátoron rendben** (ideiglenes fiókok a teszt DB-n, a végén törölve): elfogadás → kezdőlap, 3 napon belüli változás a nem csapattagnak → a hirdetés, csapattagnak → Csapataim, csapatmeghívó → a meghívó elfogadása; háttérből a rendszerértesítésre, nyitott appban a felső sávra koppintva. **Ellenőrzés 360/390/430 képponton, világosan és sötéten** (kapitányi és matrózi oldalak, hosszú hajó- és kapitánynév, egy elem, hiányzó kép): három hibát találtunk és javítottunk: (1) a nyitott appban felül megjelenő értesítés hosszú szövege nem vágódott két sorra (`block` felülírta a `line-clamp`-et); (2) a csapatmeghívó ablak telefonon magától billentyűzetet nyitott az e-mail-mezőn, eltakarva a Megosztás gombot; (3) 360 px-en a matróz alsó sávjában a „Szabad helyek” felirat levágódott, ott „Helyek”. A felugrók érintéssel záródnak (háttérre koppintás, a sáv X-e). Hátra az iPhone-on, TestFlightról: a megosztó mindkét helyen (9.1-es build), értesítésre koppintás útvonalai, a „Kint van a hirdetésed” lap Megosztás/Link másolása gombjai 360–430 px-en (ezt az emulátoron nem próbáltuk, mert új hirdetés feladása kellene). | Claude, te az iPhone-próba |
| jan. 11–14. | 5. Bolti anyag (Sonnet, M): leírás, kulcsszavak, képernyőképek (a teaser-videók szkriptjeivel, bemutatóadattal, valódi nevek nélkül); adatvédelmi címkék (Apple) és adatbiztonsági űrlap (Google); korhatár-besorolás; az Apple ellenőrzőinek próbafiók és magyarázat. Az adatkezelési tájékoztató kiegészítése: eszközazonosító, Firebase (Google), Apple-belépés. | Claude, te jóváhagyod. **December 21.: kész jóváhagyásra** (`C:\Users\Dani\Downloads\bolti-anyag`, README-vel): magyar és angol bolti szövegek (karakterszámmal), 7 képernyő iPhone 6,9" (1320×2868), 6,5" (1284×2778) és Androidra (1080×2160), nyersen és felirattal, a teszt DB-n ideiglenes bemutatóadattal (kitalált nevek; utána törölve, a teszt hirdetései visszakapcsolva); Apple adatvédelmi címkék és Google adatbiztonsági űrlap tételesen a kódból; korhatár-kérdőívek; az Apple ellenőreinek megjegyzése (magyarul, angolul) és próbafiók-szkript (`eszkozok/proba-fiok-eles.mjs`, **élesen még nem futott**, jóváhagyás kell). **Döntések (december 21.):** kereskedő; a fejlesztő neve a sajátod. Szövegek, korhatár- és adatvédelmi válaszok jóváhagyva. **Élesen kint** (jóváhagyással, `main` = 0387d2f): az Adatkezelési tájékoztató kiegészítve (Apple-belépés és a token visszavonása, push/Firebase, app; hatály 2026.12.22.; a Vercel lefutott, az éles oldalon látszik). **Éles próbafiókok** (jóváhagyással, az éles Supabase-ben): `appreview-kapitany@` és `appreview-matroz@matrozkereso.com` (a jelszavakat te adtad meg, a repóban nincsenek), a kapitánynak „Próbahajó” és egy 2027. április 22-i edzés, a matróz a csapat tagja; nyilvános hirdetés nincs. Az ellenőrzés után törölhetők (`proba-fiok-eles.mjs torles`, vagy a Supabase-ben). **PrivacyInfo.xcprivacy** az iOS-appban ([mobile/ios/App/App/PrivacyInfo.xcprivacy](mobile/ios/App/App/PrivacyInfo.xcprivacy), követés nincs, a címkékkel egyezik); az iOS-építés (teszt) a feltöltésre vár. **December 21. este, App Store Connect (éles app, Claude a Chrome-odban, beküldés nélkül):** szövegek, URL-ek, szerzői jog („2026 Herkó Dániel”), kézi kiadás; 7 feliratos kép a kötelező 6,3"-os (1206×2622, a 6,9"-osból kicsinyítve: `kepek/iphone-6.3`) és a 6,9"-os helyre; alcím, kategória (Sport, Közösségi háló), korhatár 4+, tartalomjogok; adatvédelmi URL és a 11 adattípus a 02-es fájl szerint (**a „Publish” gomb a tiéd**, nyilatkozat); ingyenes, 174 ország (Kína nélkül: ott MI- és biztonsági nyilatkozat kellene), Mac és Vision Pro ki. **iOS-építés javítva** (dc941e9): minden GitHub-futás új „Apple Development” tanúsítványt kért, és betelt a 10-es korlát („Choose a certificate to revoke”); az archiválás előtt a [mobile/scripts/revoke-ci-dev-certs.mjs](mobile/scripts/revoke-ci-dev-certs.mjs) visszavonja a korábbi futások („Created via API”, 60 percnél régebbi) fejlesztői tanúsítványait; utána a teszt-építés lefutott és feltöltve. Utána (te, december 21.): a két próbafiók jelszava SQL-lel új, véletlenre cserélve (a korábbi a saját jelszavad volt), az App Review rész kitöltve és mentve, App Privacy közzétéve, **DSA-kereskedői státusz beadva, „In Review”** (a dokumentum nyelvei közt magyar nincs, ezért angol nyelvű irattal; az ellenőrzés napokig-hetekig tarthat, a TestFlight-os próbaüzemet nem akasztja). December 21-én a 14. futás kétszer is „not acquired by Runner” hibával állt le (a GitHubnak nem volt szabad macOS-gépe). **December 22.: az éles iOS-build kész** (15. futás, `main` = ba42b5e, `eles`; PrivacyInfo-val), a TestFlighton „Ready to Submit”, és **hozzárendelve az 1.0-s verzióhoz** (mentve, beküldés nélkül; az „Add for Review” gomb már aktív, a beküldés a tiéd január 15. körül). A kínai biztonsági és MI-nyilatkozat sávja csak figyelmeztetés: Kína ki van zárva az elérhetőségből. **December 22., Google Play előkészítése:** a kicsinyített (R8) éles változat emulátoron rendben (indulás, Google-belépés ablaka, megosztó, vissza gomb). Az aláírt AAB-t a [mobile/scripts/android-release.ps1](mobile/scripts/android-release.ps1) készíti el, a feltöltési kulcs és a jelszava nálad marad (próbakulccsal az aláírás útja ellenőrizve). Elkészült a Play ikonja, kiemelt képe és a kitöltési lap (`bolti-anyag/szovegek/06-google-play-kitoltes.md`). **A Console-ban még semmi sincs kitöltve:** a fejlesztői fiók igazolásáig alkalmazás sem hozható létre. Még aznap: az aláírt AAB elkészült (a feltöltési kulcs ujjlenyomata a `lib/app-links.ts`-ben, `test` ág), a kereskedői nyilatkozat kész, a személyazonosság ellenőrzés alatt. Hátra neked: az androidos eszköz igazolása (valódi androidos telefonon a Play Console alkalmazás), telefonszám-igazolás; utána az adatlap, az űrlapok, a zárt teszt sávja, majd a Play aláíró kulcsának ujjlenyomata az App Linkshez és a Google-belépéshez. |
| jan. 10-ig | Androidos tesztelők: legalább 12, inkább 15–20 ember androidos telefonnal és Google-fiókkal, akik 14 napig bent maradnak a zárt tesztben. Legjobb, ha a próbacsapatok tagjai, ezért **a kapitányok megkeresése január elejére kerül** (a második fele helyett); kiegészíthető családdal és ismerősökkel. | **te** |
| jan. 15. | 6. Android zárt teszt indul a Play Áruházban (14 nap). iPhone: TestFlight a próbacsapatoknak, és beküldés az App Store-ba. | Claude, te a beküldéseket |
| jan. 15–31. | Tartalék: az Apple esetleges elutasítása, javítások a tesztelők visszajelzése alapján. Jan. 29. után kérjük az androidos éles hozzáférést (a Google néhány nap alatt átnézi). | Claude |
| febr. 1. | **Próbaüzem:** iPhone-on az App Store-ból, Androidon a zárt tesztből (ugyanaz az app a Play Áruházból, a meghívó linkkel); február közepétől Androidon is bárkinek. A webes oldal marad, azzal is lehet használni. | |

**Neked kell eldönteni, mire beküldjük:**
- **Kereskedői státusz:** az EU-ban az Apple és a Google is megkérdezi, hogy kereskedő vagy-e. Egyéni vállalkozóként valószínűleg igen, és akkor a címed, a telefonszámod és az e-mail-címed nyilvánosan látszik a bolti adatlapon.
- **A fejlesztő neve:** egyéni fejlesztői fióknál a boltban a saját neved látszik eladóként, az app neve „Matrózkereső” marad.

**Költség:** az Apple 99 USD/év, a Google egyszer 25 USD. A Firebase push-értesítései ingyenesek, és a GitHub macOS-építése is (nyilvános repó).

**Kockázatok:**
- **Az Apple elutasítja (4.2):** erre van a januári tartalék.
- **Kevés androidos tesztelő:** ha 14 napon belül valaki kilép, csúszik az androidos éles indulás. A próbaüzem a zárt tesztben ettől még mehet.
- **A fiókok azonosítása elhúzódik az ünnepek miatt.**
- **Az Apple új Xcode-ot követel:** ez a Capacitor frissítésével jár.

### 4.4 Később, a tapasztalatok alapján

- [ ] Társkapitány: más is kezelheti a csapatot.
- [ ] Ismétlődő esemény, például heti edzés.
- [ ] Hajós szerepek 2–4. fázis: matróz profil („Mit vállalnál?”) és jelentkezés posztra; poszt a csapattagoknál; a fiók-szerepkör egyszerűsítése.
  - [x] 4. fázis, első lépés (december 13., `test` ágon): **a fiók szerepe a hajót követi.** Külön szerepkapcsoló nincs, mert a felület eddig is a hajótulajdon alapján döntött. Hajófelvételkor a `users.role` kapitány lesz, az utolsó hajó nélkül matróz; a tapasztalati szint megmarad, közvetlenül továbbra sem írható át. A matróz kezdőlapján „Van saját hajód?” kártya, a Profilomban „Kapitány is vagy?” rész; mindkettő a `/kapitany-dashboard?hajo=uj` hajófelvételt nyitja, mentés után a kezdőlap kapitányi Első lépései jönnek. Látványterv: https://claude.ai/artifact/KvRjWQbGEFsZnStaLjbbRN
    - [x] [role-follows-boat-migration.sql](supabase/migrations/role-follows-boat-migration.sql) a teszt DB-n (december 13.; élő próba ideiglenes fiókkal 11/11, a felület 360/390/430/1440 képponton, világosan és sötéten rendben).
    - [x] Élesen is (december 13., 23:40 körül, jóváhagyással): előtte mentés a `mentes_elesites.users_role_20261213` táblába (RLS-sel), a migráció után a trigger él, a 3 fiókból a 2 hajós kapitány lett, a szintek nem változtak. Utána a kód kiadva (`main` = 17e9569).
    - [x] A Facebook-oldal Regisztráció gombja azóta a `https://www.matrozkereso.com/?auth=register` címre visz (december 13.).
- [x] Egységes helyszín (december 15., **élesen kint**: a migráció az éles DB-n, utána `main` = 97a465d). A hajó kikötője, az esemény és a hirdetés helyszíne szabad szöveg marad, mellé a szerver egy stabil települést is ment (`place_key`).
  - [lib/places.ts](lib/places.ts): 48 település (északi / déli part, egyéb: Velencei-tó, Tisza-tó, Fertő, Budapest), koordinátával, gyakori alakokkal (Füred, Kenese, Földvár, `BalatonBadacsony`, a naptár „Bdacsony” elírása) és kikötőkkel (Balatonfüred: BYC, Füredi Yacht Club, Déli kikötő; Balatonföldvár: Spartacus). `findPlace(szöveg)` egész szóként, részenként keres, a leghosszabb egyezés nyer; a versenynaptár minden helyszínét ismeri.
  - [components/place-input.tsx](components/place-input.tsx): javaslatlista a [boat-type-input.tsx](components/boat-type-input.tsx) mintájára, gépelés közben („füre” → Balatonfüred, Balatonfüred, BYC …); szabad szöveg is marad. Hat mezőben: hajó kikötője (Hajó felvétele, regisztráció), esemény új és szerkesztő ablaka, hirdetés felvétele és szerkesztése. Más helyszínmező nincs.
  - Versenynaptár: betöltéskor a település ismert alakját a szabályos névre javítja („Siofok” → „Siófok”, „Bdacsony” → „Badacsony”); kikötőt vagy összetett szöveget nem ír át. A mentett és a beépített példányra is hat.
  - [place-keys-migration.sql](supabase/migrations/place-keys-migration.sql) (47. sor a migration-status.sql-ben, a [schema.sql](supabase/schema.sql) frissítve): `place_key` a `boats`, `ads`, `boat_events` táblán; a szerver triggere minden mentéskor kiszámolja (`place_key_for`), a kliens nem írhatja (a trigger felülírja, az eseménynél oszlopjog sincs). A keresési alakokat a `node scripts/generate-place-sql.mjs` generálja a lib/places.ts-ből, a `lib/places.test.ts` őrzi az egyezést; a lista módosítása után a migrációt újra kell futtatni.
  - Időjárás: az `/api/weather` a lista koordinátáját használja, ha a helyszín vagy a kikötő ismert; az Open-Meteót csak egyezés nélkül kérdezi. (A település ugyanazzal a szabállyal jön ki a szövegből, mint a mentett `place_key`, ezért a kliensnek nem kell külön kulcsot küldenie.)
  - Teszt DB-n lefutott (december 15.). Egyezés nélkül maradt a feltöltéskor (a teszt kitalált adata): hajó kikötője 4 sor („asd”, „Bikini Bottom” és két Balaton-előtagos írásmód, ezeket azóta az alakok közé vettük); hirdetés helyszíne 6 sor („asd”, „Asd”, „pornoapati”), esemény helyszíne 3 sor („Asd”, „Mályi”, „Balatontihany” → azóta egyezik). Élesen: 3 hajóból 2, 3 hirdetésből 3, 5 eseményből 5 kapott kulcsot; egyezés nélkül egy hajó kikötője maradt („Kingdom of Somogy”, nem valódi hely). A három trigger él.
  - Ellenőrzés: tsc, lint, vitest rendben; élő próba a teszten ideiglenes kapitánnyal (hajó, esemény, hirdetés a listából és szabad szöveggel, hamis `place_key` felülírva) és képek a javaslatlistáról 360/390/430/1440 képponton, világosan és sötéten, a lista érintéssel is záródik (Letöltések › helyszin-kepek).
  - **Erre épülhet** a part vagy település szerinti szűrő a Szabad helyeken, később a térkép (a `place_key` és a lib/places.ts koordinátái kész; egyik sem része ennek a lépésnek).
- [ ] Részvételi statisztika a kapitánynak.
- [x] E-mail-cím módosítása a profilban (december 14., élesen).
  - [x] Elkészült a `test` ágon (december 14.): Profilom, két megerősítő levél (mindkét projektben be van kapcsolva a „Secure email change”), magyar sablon a teszt Supabase-ben, [email-change-sync-migration.sql](supabase/migrations/email-change-sync-migration.sql) a teszt DB-n. Élő próba ideiglenes fiókokkal a helyi oldalon, a ténylegesen kiküldött levelek linkjeivel (matróz, kapitány, Google-azonosítós fiók).
  - [ ] Valódi Google-fiókkal: csere után is beenged a Google (a Supabase forrása és az azonosítók ellenőrzése szerint igen).
  - [x] Élesen (december 14., jóváhagyással): a migráció az éles DB-n (a hivatkozott oszlopok megvannak, a trigger aktív), a kód kiadva (`main` = c427131), a magyar sablon és tárgy az éles Supabase-ben. Élesen valódi címcserével még nem próbáltuk.
- [ ] Több hajó egy kapitánynak (a hajó törlése külön pont a 4.2-ben; ehhez a `boats_one_live_per_user_idx` megszüntetése is kell).
- [ ] Karbantartás: a használatlan fájlok és a séma mentése a repóba.
  - [x] SQL-fájlok rendezve (december 13.): a migrációk a `supabase/migrations/`, a kézi segédszkript a `supabase/admin/` mappában. A csomagok tartalma nem változott.
  - [x] Sémapillanatkép (december 13., a teszt projektből): [supabase/schema.sql](supabase/schema.sql), a [schema-export.sql](supabase/rollout/schema-export.sql) kimenete. Az éles sémával összevetve (december 13.): az RLS, a `public` táblák szabályai, a jogosultságok, a nézetek és a függvények logikája egyezik.
  - [x] Az éles táblaszerkezet régi eltéréseinek rendezése (december 15., jóváhagyással): [legacy-columns-and-timestamps-migration.sql](supabase/migrations/legacy-columns-and-timestamps-migration.sql). Az `ads` és az `applications` `created_at` oszlopa élesen időzóna nélküli volt (a kódban nem volt kiegyenlítés), ezért az értesítésekben a jelentkezés ideje 1–2 órával korábbinak látszott. Az értékek valóban UTC-ben voltak (egy jelentkezés 17:50:29, a kapitány értesítése UTC-ben 17:50:30), ezért az átalakítás `AT TIME ZONE 'UTC'`-vel `timestamptz` lett. Törölt kezdeti oszlopok: `users` (`hashed_password`, `boat_*` ×5, `crew_type`, `sailing_level`, `preferred_post`, `last_login_at`, mind üres, és az 5 sorban kitöltött, de nem használt `updated_at`), `applications` (`position`, `experience_level`, üresek). A kód egyikre sem hivatkozott. Előbb a teszt DB-n (visszagörgetett próba az éles régi állapotra, majd a valódi futás), élesen előtte mentés: `mentes_elesites.users_20261215`, `applications_20261215`, `ads_20261215` ([mentes-regi-oszlopok-20261215.sql](supabase/rollout/mentes-regi-oszlopok-20261215.sql); a `mentes_elesites` törlésekor ezek is mennek).
  - Még nyitva az éles táblaszerkezetből (ártalmatlan, vagy a kód miatt maradt): `users.role` enum (`user_role`), `email`/`full_name` not null + unique, nincs FK az `auth.users`-re és `users_level_check`; `ads.title`, `boat_id`, `user_id` nullable, `start_date` not null; FK-k cascade nélkül (a fióktörlés sorban töröl); `boats_user_id_unique` (több hajó bevezetésekor törölni).
  - [x] A 4200 soros kapitányi felület felbontva (december 13.): a fő fájl ([skipper-dashboard.tsx](components/skipper-dashboard.tsx)) 253 sor, a részek a `components/skipper-dashboard/` mappában vannak (adatbetöltés, műveletek hookokban, fülek és ablakok külön), egyik sem hosszabb 600 sornál. A kinézet és a viselkedés nem változott. December 13-án kiadva élesre.
  - [x] A régi lint-hibák javítva (december 13.), a lint a CI része. A kockázatos helyeken soronkénti, indokolt kivétel maradt.
  - [x] A teszt-adatbázis ébren tartása: a reggeli ellenőrzés a teszt `/api/health` címét is meghívja, riasztás nélkül. December 13-án kiadva élesre (az ütemezett futás a `main` ágról indul).
  - [x] A betöltési vázak igazítása a valódi tartalomhoz (december 19., élesen december 20., `main` = 323f8bb): a váz a kész oldal szerkezetét követi, a kulcsblokkok helyét valódi tesztfiókokkal mértük (kapitány, aktív és új matróz; 390 px-es elrendezés és asztali nézet). A Csapataim váza előtte naptárral kezdődött, a valódi oldal hajókártyával, eseményekkel, tagokkal (telefonon a naptár az utolsó); most ugyanaz a sorrend, és a böngésző megjegyzi az alakját (nincs csapat, egy, több: `lib/teams-shape.ts`). A kezdőlap új matrózalakja (`lib/home-kind.ts`: `newcomer`), a „következő esemény” kártya közös váza, a Hajóm és a Profilom vázának igazítása.

## 5. Amit csak te tudsz megcsinálni

| Mikor | Mit | Idő |
|---|---|---|
| dec. 11. | ~~Resend API-kulcs beillesztése a Supabase SMTP-beállításába~~ kész | 3 perc |
| dec. 11. | ~~Jóváhagyás: éles SQL és kiadás~~ kész | 5 perc |
| dec. 13. | ~~Google Search Console beállítása (6.5)~~ kész | 10 perc |
| dec. 14–20. | Füstteszt telefonon, két valódi e-mail-címmel (6.3); benne az e-mail-cím cseréje, utána belépés Google-lel (4.4) | 30 perc |
| ráér | Havi költési keret az Anthropic Console-ban (december 20-án 5 USD előre feltöltve, ha elfogy, újratöltés) | 2 perc |
| dec. 16. után | Az első kitett Facebook-poszt megnézése kijelentkezve (6.5) | 2 perc |
| dec. 17–22. | Apple Developer (egyéni, 99 USD/év, a saját Apple ID-ddal) és Google Play-magánfiók (25 USD, a saját Google-fiókoddal) (4.8) | kb. 1 óra |
| jan. 10-ig | Legalább 12 (inkább 15–20) androidos tesztelő a zárt teszthez (4.8) | kb. 30 perc |
| jan. 15. körül | Kereskedői státusz és a bolti adatlap jóváhagyása, beküldés (4.8) | kb. 30 perc |
| január eleje | 2–3 kapitány megkérése (szöveg: Kampányszövegek) | 10 perc |
| március közepe | Posztok és levelek kiküldése (szöveg: Kampányszövegek) | kb. 1 óra |

## 6. Kiadás az élesre

**A sorrend kötelező: előbb az adatbázis, utána a kód.** Az új kód minden bejelentkezett kérésnél meghívja az `is_active_user` adatbázis-függvényt. Ha ez hiányzik, minden API-hívás hibával tér vissza. A migrációk után viszont a régi oldalon a hirdetés törlése nem működik, ezért a kettő egymás után, egyben történjen.

### 6.1 Előkészítés (bármikor, az élő oldalt nem érinti)

**Ellenőrizve 2026. december 10-én:**

- [x] Az éles és a teszt oldal külön Supabase projektet használ.
- [x] A matrozkereso.com átirányít a www-re, a test.matrozkereso.com él.
- [x] A teszt ki van zárva a keresőkből, a magyar 404-es oldal működik.
- [x] A Resend domain hitelesített (DKIM, DMARC), a válaszok a matrozkereso@gmail.com címre mennek. December 14. óta a válaszcím hello@matrozkereso.com: a GoDaddy DNS-ben két MX (`mx1`, `mx2.forwardemail.net`) és egy `forward-email=` TXT rekord továbbít a Gmailre (ezeket ne töröld).

**Supabase, éles projekt (matrozkereso), ebben a sorrendben.** Mind kész, december 11.

1. [x] Authentication → Emails → SMTP Settings. Saját levélküldő nélkül a megerősítő levelet csak a projekt tagjai kapják meg, vagyis az élesen kívülálló most nem tud regisztrálni. A sablonok is csak ezután szerkeszthetők. Ugyanaz kell, mint a teszten: host `smtp.resend.com`, port `465`, felhasználó `resend`, jelszó egy Resend API-kulcs (**te**), feladó `hello@matrozkereso.com`, név `Matrózkereső`. A levélkorlátot (Authentication → Rate Limits) a próbaüzem előtt óránként 100-ra emeljük: december 14-én mindkét projekten megvan.
2. [x] Authentication → URL Configuration. Site URL: `https://www.matrozkereso.com`, www-vel és a végén perjel nélkül. Átirányítási cím (Redirect URLs) nem kell, a teszten sincs.
3. [x] Authentication → Sign In / Providers: a „Confirm email” **maradjon bekapcsolva**. A meghívók védelme arra épül, hogy az e-mail-cím valóban a felhasználóé.
4. [x] Advisors → Security Advisor: az ERROR szintű tételeket javítani kell. Három kivétel szándékos, mert csak azt adják ki, amit kell: `public_profiles`, `visible_event_participant_profiles`, `public_application_counts`. Az elsőt a kiadás törli.

A két levélsablon ([confirmation.html](supabase/templates/confirmation.html), [recovery.html](supabase/templates/recovery.html)) csak a kiadás után kerül be (6.2, 7. lépés). Tárgyak: „E-mail cím megerősítése” és „Elfelejtett jelszó visszaállítás”.

**Vercel:**

- [x] Environment Variables, a [.env.example](.env.example) szerint. Production: `NEXT_PUBLIC_APP_URL=https://www.matrozkereso.com`; a `NEXT_PUBLIC_TEST_MODE` csak a Preview környezetben van (`true`). A Supabase-cím az éles projektre mutat, a kulcsok korábbról megvannak. Az értékek megtekintéséhez és átírásához a Vercel e-mailben küldött kódot kér, ezt neked kell beírnod. A kód élesen ettől függetlenül is a www-s címet használja, és nem kapcsol tesztüzemet.
- [x] A Production Branch a `main`.
- A napi futást a [vercel.json](vercel.json) állítja be, külön teendő nincs vele.

### 6.2 A kiadás napja

Hétköznap délelőtt, egyben, nagyjából 1 óra. Az első kiadás december 11-én, 13 óra körül volt; a 9. pont van hátra.

1. [x] „Hatályos” dátum a kiadás napjára: [app/aszf/page.tsx:25](app/aszf/page.tsx#L25) és [app/adatkezelesi-tajekoztato/page.tsx:25](app/adatkezelesi-tajekoztato/page.tsx#L25).
2. [x] Az éles projekten a [migration-status.sql](supabase/rollout/migration-status.sql). December 11-én ezek hiányoztak: 1, 20–24, 26, 27, 35–40.
3. [x] `node scripts/build-rollout-sql.mjs eles`, majd a `supabase/rollout/eles-csomag.sql` teljes tartalma az éles SQL Editorba (**a te jóváhagyásoddal**). Először mentést készít, utána sorban lefuttatja a hiányzó migrációkat. Egyetlen tranzakció: ha bármelyik lépés hibázik, semmi nem változik. A Supabase figyelmeztet, hogy a csomag RLS nélkül hoz létre táblákat: ez téves riasztás, mert a csomag ciklusban kapcsolja be, a mentés pedig zárt sémában van. Ezért a „Run without RLS” a jó választás, így pontosan a kipróbált csomag fut le.
4. [x] Az eredmény a migrációk listája: minden sor `true` vagy `null`.
5. [x] Admin jog: `insert into public.admin_users (user_id) values ('<felhasználói azonosító>');`. Az azonosító az Authentication → Users listában van. December 11-én a te fiókod kapta meg; a teszten még egy admin van, az élesen nincs.
6. [x] A `test` ág átvitele a `main`-re (**a te jóváhagyásoddal**). A `main`-en nincs külön commit, ütközés nem lesz. A Vercel magától kiadja.
7. [x] A két levélsablon beállítása az élesen, ugyanúgy, mint a teszten (6.1). Előbb nem szabad, mert az `/auth/confirm` oldal a régi változatban nincs meg.
8. [x] Gyors ellenőrzés: nincs „Tesztüzem” sáv, a robots.txt és a sitemap.xml az éles címeket adja.
9. [ ] Füstteszt (6.3).
10. [x] A mintahirdetések és a próbafiókok törlése (december 11.): az adatbázisban a te fiókodon és a visszajelzéseken kívül minden, a tárolókban a hajóképek és a régi profilképek. A füstteszt próbafiókjait a végén a fióktörlés viszi el, az adataikkal együtt.

### 6.3 Füstteszt az élesen

Géppel, amit lehet; telefonon, két valódi e-mail-címmel (**te**):

- [ ] Regisztráció: megjön a megerősítő és az üdvözlő levél, a link működik.
- [ ] Jelszó-visszaállítás.
- [ ] Kapitány: hajó képpel, esemény találkozóval, hirdetés, csapatmeghívó.
- [ ] Meghívó link: a másik telefonon megnyitva regisztráció és csatlakozás, a kapitánynál jóváhagyás, a tag levelet kap.
- [ ] Csapattag: válasz egy eseményre a levélből és a Csapataim oldalon.
- [ ] Egy holnapi próbaesemény módosítása: a tag pár percen belül levelet kap.
- [ ] A tag igent mond a holnapi eseményre, majd lemondja: a kapitány egy percen belül levelet kap.
- [ ] Hirdetés: közzététel után a link WhatsAppban és Messengerben is a hajó képével jelenik meg.
- [ ] Telefonon a kezdőképernyőre téve a Matrózkereső ikonjával, böngészősáv nélkül nyílik meg.
- [ ] Jelentkezés a linkről, fiók nélkül: regisztráció és megerősítés után magától elmegy, a kapitány levelet kap. Elfogadás, elutasítás és lemondás is működik.
- [ ] Az esemény más napra tétele: a hirdetésen is átíródik, a jelentkező egy percen belül levelet kap.
- [ ] Üzenet a résztvevőknek: megérkezik, és a válasz a kapitányhoz megy.
- [ ] Admin oldal: a Statisztikák betöltődik; egy próbabejelentésről megjön a levél. Fióktörlés egy próbafiókkal.

### 6.4 Ha baj van

- **Hibás kód:** Vercel → Deployments → az előző éles kiadás → Instant Rollback. Az adatbázist nem kell visszaállítani. A javított változatot utána kézzel kell élesre tenni (Promote to Production).
- **Elrontott adat a kiadáskor:** a mentés a `mentes_elesites` sémában van, táblánként. A visszatöltést Claude írja meg, kézzel ne próbáld.
- **Később törölt adat:** a napi mentésből, a `scripts/restore-backup.mjs` segítségével.

### 6.5 A kiadás után

- [ ] Másnap: lefutott-e az esti futás (a `job_runs` táblában a tegnapi sor kész), és van-e mentés a „mentesek” tárolóban (Claude).
- [ ] 3 napig naponta hibaellenőrzés (Claude).
- [ ] Facebook Sharing Debugger: „Scrape Again” a www.matrozkereso.com-ra, és egy hirdetés linkjének előnézete.
- [x] Google Search Console (december 13., a matrozkereso@gmail.com fiókban): `matrozkereso.com` domain tulajdon igazolva GoDaddy TXT rekorddal (a rekordot ne töröld), sitemap beküldve, a kezdőlapra és a Szabad helyekre indexelés kérve (mindkettő már benne volt a Google-ban).
- [x] A sitemap 2 „Invalid date” hibája javítva és kiadva (`main` = 81422a8), a Search Console-ban az állapot „Success”, 7 oldal.
  5. Egy hét múlva az Oldalak jelentésben: a kezdőlap, a Szabad helyek és a hirdetések indexelve vannak, a test.matrozkereso.com nincs benne.

  Nem kötelező: Bing Webmaster Tools → importálás a Search Console-ból, 2 perc.
- [x] Meta-alkalmazás élesítve (Live mód, december 13.). A saját oldalra posztoláshoz a Standard hozzáférés elég, App Review és üzleti ellenőrzés nem kell.
- [ ] Az első Live módban kitett posztot bejelentkezés nélkül ellenőrizni.
- [ ] December 25. után a mentés törlése: `drop schema mentes_elesites cascade;` (előtte friss napi mentés legyen a „mentesek” tárolóban, utána ellenőrizni, hogy a séma eltűnt). A törölt fiókok adatai nem maradhatnak meg benne.

Minden későbbi kiadás: munka a `test` ágon, új migráció előbb az élesen, majd `test` → `main`.

## 7. Próbaüzem (február, 4 hét)

**Kik:** 2–3 kapitány a teljes csapatával, nagyjából 20–30 ember. Olyan csapat kell, amelyik 2027-ben versenyez, és most csoportban vagy telefonon szervez.

**Mit kérünk tőlük:** a kapitány felveszi a hajót, meghívja a csapatot, és a versenynaptárból beteszi a tavaszi eseményeket. A tagok válaszolnak. A megkeresés, a részletek, a csapatnak szóló üzenet és a záró kérdések szövege a „Kampányszövegek” dokumentumban van.

| Mit mérünk | Cél |
|---|---|
| A meghívottak közül ennyien lépnek be egy héten belül | 70% |
| Egy eseményre ennyien válaszolnak 5 napon belül | 70% |
| A kapitányok a próbaüzem után is ezt használnák | legalább 2-ből 2 vagy 3-ból 2 |
| Nyitott súlyos hiba a végén | 0 |

**Hetente:** a hétfő esti heti jelentés (levél) csapatonként mutatja a számokat, ehhez nem kell az admin oldalt nézni. Neked ez 10 perc.

**Mit mutat a levél** (december 14.; [lib/trial-stats.ts](lib/trial-stats.ts)), minden hajóra, amelyen a kapitánnyal együtt legalább 3 ember van:

- belépés a meghívó után 7 napon belül és válasz az eseményre 5 napon belül, a 70%-os célhoz mérve. „A héten” az, aminek a határideje az elmúlt 7 napban járt le, „összesen” minden lejárt határidejű;
- a meghívottak, a belépettek, a linken csatlakozottak és az események száma;
- a hét új visszajelzései, és az a hiba, amelyikben szerepel a csapat valamelyik azonosítója. **A legtöbb hibáról nem látszik, kié**, ezért a levél az egész oldal heti hibaszámát is kiírja;
- külön sorban a 3 fő alatti hajók, amelyeknek van meghívottja, hogy egy elakadt meghívás is látsszon.

Claude a levél elején ezekből is ír értékelést; a számokon kívül csak a hajónevet kapja meg.

**Amire figyelni kell:**

- A belépési arány csak az e-mailes meghívókból számol. A linken csatlakozóknak nincs „meghívás” időpontja, róluk csak darabszám van.
- A válasznál az 5 nap az esemény felvételétől számít, aki később lépett be, annál a belépésétől. Aki az esemény lezajlása után lépett be, attól nem várunk választ. Az admin Statisztikák is így számol.

**Próba a teszten:** `node scripts/run-daily-job.mjs https://test.matrozkereso.com --csak-heti`. A levél a teszt üzemeltetői címére megy, a tesztcsapatok nem kapnak semmit, és a szövege a terminálban is megjelenik.

**Ha nem teljesül:** a nyílt indulás előtt kiderítjük az okát (nem jön meg a levél, nem értik a lépést, nincs rá szükség), és azt javítjuk.

## 8. Nyílt indulás (március közepe)

1. **Tartalom előbb:** a próbacsapatok adják fel a szabad helyeiket, hogy az első látogató ne üres oldalt lásson. Cél: legalább 10 valódi hirdetés.
2. **Hol szólunk:**
   - vitorlás Facebook-csoportok, hirdetésenként a saját oldal linkjével;
   - vitorlás klubok és kikötők levélben;
   - a próbacsapatok saját köre.
3. **Szövegek:** készen vannak (december 10.) a „Kampányszövegek” dokumentumban: Facebook-posztok, levél a kluboknak és kikötőknek, rövid útmutató kapitányoknak. A Google Search Console lépései a 6.5-ben.
4. **Az első két hét:** naponta hibaellenőrzés, a bejelentések 24 órán belüli elbírálása.

## 9. Üzemeltetés és költség

| Szolgáltatás | Ingyenes csomag | Mikor kell fizetős | Ára kb. |
|---|---|---|---|
| Supabase | nincs beépített mentés (a saját napi mentésünk pótolja), egy hét tétlenség után leáll | a nyílt induláskor | 25 USD/hó; ha a teszt is ugyanabban a szervezetben van, 35 |
| Resend | napi 100, havi 3000 levél | ha a napi levélszám tartósan 80 fölött van | 20 USD/hó |
| Vercel | napi egy időzített futás, 1 óráig őrzött napló; a feltételek szerint csak nem üzleti használatra | a nyílt induláskor (vagy a Vercel írásos válasza szerint) | 20 USD/hó |
| Anthropic | nincs; 5 USD előre feltöltve | folyamatos | becslés: 5–10 USD/hó a nyílt indulás után |
| Apple Developer | nincs | befizetve, lejár 2027. december közepén | 99 USD/év |
| Google Play | nincs | befizetve | 25 USD egyszer |
| Domain (GoDaddy) | nincs | lejár 2027. szeptember 25-én | éves díj |

- A próbaüzem a Supabase és a Vercel ingyenes csomagjába belefér. A Resend napi 100 levele csak akkor elég, ha a csapatok nem egy napon indulnak (lásd lent).
- A Resend keretébe minden levél beleszámít: a regisztráció megerősítése is, és a teszt oldal levelei is (egy fiókot használnak). Az oldal napi számlálója (`EMAIL_DAILY_CAP`, 80) a megerősítő, az üdvözlő és a felvételi leveleket nem látja, ezért a regisztrációkat nem védi.

**Mennyi levél egy új ember** (e-mail-címes regisztrációval):

| Hogyan kerül be | Levelek | Darab |
|---|---|---|
| E-mail-meghívóval | meghívó, megerősítő, üdvözlő, „felvettek a csapatba” | 4 |
| Meghívó linkkel | megerősítő, üdvözlő, „felvettek a csapatba” (és háromóránként legfeljebb egy levél a kapitánynak a kérésekről) | 3 |
| Linkkel és Google-belépéssel | üdvözlő, „felvettek a csapatba” | 2 |

**Próbaüzem, 3 kapitány és 27 tag:**

| Eset | Indulás napja | Elég a 100? |
|---|---|---|
| Mindhárom csapat egy napon, e-mail-meghívóval | 6 + 27 × 4 = 114, és este még akár 27 összefoglaló: kb. 140 | nem |
| Mindhárom csapat egy napon, linkkel | 6 + 27 × 3 = 87, a kapitányi levelekkel kb. 95, az összefoglalókkal kb. 120 | nem |
| Naponta egy csapat (10 fő), e-mail-meghívóval | 2 + 9 × 4 = 38, összefoglalókkal és a többi csapattal kb. 70 | igen |

**Döntés:** a csapatok külön napon induljanak, lehetőleg meghívó linkkel. Ha ez nem tartható, a próbaüzem hónapjára Resend Pro (20 USD). Ha a keret elfogy, az összefoglaló másnap megy ki, de a megerősítő levél nem megy el, és az ember nem tud belépni.
- Ha egy Supabase projekt „Paused” állapotban van, a „Restore project” gombbal indítható újra.
- A GitHub repó nyilvános. Titok nincs benne, de a nyílt indulás előtt érdemes priváttá tenni. Előtte ki kell próbálni, mert a Vercel ingyenes csomagja privát repónál letilthatja a kiadást, ha a commit nem a tulajdonosé.

## 10. Kockázatok

| Kockázat | Mit teszünk |
|---|---|
| Üres oldal az induláskor | Előbb csapatok, utána hirdetések; nyílt indulás csak legalább 10 hirdetéssel |
| A csapat marad a régi csoportjában | Meghívó link és levél, hogy ne kelljen külön megnyitni az oldalt |
| Spambe kerülő levelek | Hitelesített domain, kevés levél, leiratkozás; december 14-i mail-tester: megerősítő 8,8, meghívó 6,9, összefoglaló 10/10. A Gmail-es válaszcím helyett december 14-től hello@ (MX-továbbítás); a javított pontszám még nincs újramérve |
| Kevés idő a projektre | Claude viszi a feladatokat, neked szakaszonként egy összefoglaló és legfeljebb három kérdés jut |
| Adatvesztés az ingyenes csomagon | Mentés minden éles SQL előtt, napi mentés a kiadástól, Pro csomag a nyílt induláskor |

## 11. Projektátnézés, december 22.

A teljes jelentés a „Matrózkereső: teljes projektátnézés” dokumentumban van a claude.ai-on, csak a te fiókodból nyílik meg. Ott van minden pont indoklása, a jogásznak szóló kérdések, a felület értékelése és a bemásolható feladatleírások.

**Röviden:** a szoftver készen áll a próbaüzemre. A csúszás veszélye a körülötte lévő feladatokban van: kapitányok, androidos tesztelők, Google-igazolás, jogász. Új funkció a próbaüzem előtt nem kell.

**Ezt tedd most:**

| # | Mit | Ki | Meddig, méret | Session |
|---|---|---|---|---|
| 1 | Telefonos próba egy ülésben: füstteszt (6.3), iPhone TestFlightról, első éles push, első Facebook-poszt kijelentkezve | te | jan. 3., 1–1,5 óra | – |
| 2 | Google Play-igazolások androidos telefonnal | te | jan. 8., 30 perc | – |
| 3 | 2–3 kapitány felkérése | te | jan. 10., 30 perc | – |
| 4 | 15–20 androidos tesztelő névsora | te | jan. 10., 30–60 perc | – |
| 5 | Jogász kiválasztása; a kérdések januárban menjenek ki, ne márciusban | közösen | jan. közepe, 1 óra | C, Opus, S |
| 6 | A bolti nyilatkozatok szövegének egyeztetése az adatkezelési tájékoztatóval, a Google-űrlap kitöltése előtt | Claude | S | A, Sonnet |
| 7 | Fiókok, kulcsok és lejáratok listája, az androidos kulcs másolatával (nem a repóban) | közösen | 1 óra | B, Opus |
| 8 | A napi mentés másolata második helyre, visszaállítási próba a teszten | Claude | M | B, Opus |
| 9 | A `mentes_elesites` törlése december 26. után (6.5) | jóváhagyás | S | B, Opus |
| 10 | A regisztráció szövegei és az előre kiválasztott szint | Claude | S | A, Sonnet |

**Elkészült az átnézés után:**

- [x] A jelentkező elérhetősége csak elfogadás után megy a kapitánynak (december 22., jóváhagyással): előbb a kód (`main` = 2648b27), utána az éles adatbázison az `applicant-contact-after-accept-migration.sql`. Csak olvasó méréssel ellenőrizve: a két élő elfogadott jelentkezőt a kapitányuk látja; függő jelentkező akkor nem volt élesen, ezt a teszten próbáltuk. (Claude)
- [x] Szövegek: adatkezelési tájékoztató 4. pont (hatályos 2026.12.22.), kezdőlap „Töltsd ki a profilodat”. Az ÁSZF 5. pontja 2027. január 8-tól módosul: addig a belépettek a kezdőlapjukon csíkot látnak, az ÁSZF oldala mindkét szöveget mutatja, és a napján magától vált (`lib/terms-change.ts`).
- [ ] Belépve élesen is megnézni az első függő jelentkezőnél: a neve látszik, az elérhetősége nem. (te; 1 perc)
- [ ] Január 8. után a csík és a régi ÁSZF-szöveg kivétele a kódból. (Claude; Sonnet, S)

**A próbaüzem előtt (február 1.):**

- [ ] App Store-beküldés január első hetében, nem 15-én: a kiadás kézi, így csak a tartalék nő. Feltétel az iPhone-próba. (közösen; Sonnet, S)
- [ ] Google Play-adatlap, zárt teszt január 15-ig. (közösen; Sonnet, M)
- [ ] Rövidebb regisztráció a meghívott csapattagnak. (Claude; Opus, M, látványtervvel)
- [ ] Levél a függő jelentkezőnek a hirdetés lezárásakor, emlékeztető a kapitánynak az elbírálatlan jelentkezőkről. (Claude; Opus, M)
- [ ] Külső figyelő a `/api/health` címre: a GitHub reggeli ellenőrzése a valóságban délután fut. (közösen; S)
- [ ] Anthropic: automatikus feltöltés vagy egyenlegriasztás. (te; 5 perc)
- [ ] A vendég kezdőlapja februárban előbb a kapitánynak szóljon. (Claude; Opus, M, látványtervvel)
- [ ] A próbacsapatok külön napon induljanak (9.). (te)

**A nyílt indulás előtt (március közepe):**

- [ ] ÁSZF és adatkezelési tájékoztató átírása a jogász válasza szerint, a mobilappal együtt. (közösen; Opus, M)
- [ ] Bejelentés bejelentkezés nélkül is, értesítő levél az admin döntéseiről. (Claude; Opus, L)
- [ ] Értesítés az ÁSZF változásáról, az elfogadott változat rögzítése. (Claude; Opus, M)
- [ ] Supabase Pro, Resend Pro, Vercel Pro: együtt kb. 65 USD/hó. (te; 30 perc)
- [ ] Biztonsági átnézés, az átnézés adatvédelmi és moderálási pontjaival. (Claude; Opus, L)
- [ ] Legalább 10 valódi hirdetés, klubok és csoportok (8.). (te)
- [ ] Egy helyettes, aki látja a riasztást. (te; 1 óra)
- [ ] A kapitányi kezdőlap és a Profilom egyszerűsítése a próbaüzem visszajelzései után. (Claude; Opus, M + M)

**Később:** társkapitány, ismétlődő esemény, part- és településszűrő, a regisztrációs ablak kitakarítása, olcsóbb modell kipróbálása a moderáláshoz. A repó priváttá tétele várhat, mert az ingyenes iPhone-építés a nyilvános repóra épül.

**Méret:** S = 5–10 perc, M = 15–30 perc, L = 30–60 perc gépi munka, a jóváhagyások nélkül; becslés.

**Nem ellenőrzött:** a vezérlőpultok (Supabase, Vercel, Resend, Anthropic, App Store Connect, Play Console) és az éles adatbázis tartalma; ezekről ez a terv volt a forrás. A jogi pontokat jogásznak kell megerősítenie.
