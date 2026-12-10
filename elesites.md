# Matrózkereső: terv és élesítés

A projekt egyetlen teendőlistája. Elöl az ütemterv és a döntések, utána a feladatok, a végén a kiadás pontos lépései. Utolsó átnézés: 2026. december 10.

## 1. Hol tartunk

- **Kód:** az új változat a `test` ágon van, és a test.matrozkereso.com-on fut. Az 1. szakasz javításai december 10-én felkerültek (`3315641`). A 114 teszt, a build és a GitHub ellenőrzése rendben.
- **Adatbázis:** a sürgős javítás mindkét projekten lefutott. A teszten a teljes próba mind a 39 pontja rendben, a megerősítő és a jelszavas levél is jó.
- **Következő lépés:** a próbaüzem funkcióinak látványterve elkészült, a jóváhagyásodra vár (4.2). Januárban jön a kiadás (6.).
- **Éles oldal:** a www.matrozkereso.com még az október 11-i változat „Tesztüzem” sávval. A saját felirata szerint csak mintahirdetések vannak rajta (most négy).
- **Határidő:** a szövetségi naptárban az első verseny 2027. április 17-én van, az első nagyhajós verseny május 1-jén, a Balatoni Évadnyitó május 8-án. A kapitányok a tavasz előtt szervezik a csapatot, ezért a próbaüzemnek februárban indulnia kell.
- **Az átnézés eredménye:** az alapok jók, a kiadás előtti hibák javítva (4.1). Néhány funkció nélkül viszont egy valódi csapat még nem tudná használni (4.2).

## 2. Ütemterv

| Mikor | Szakasz | Claude | Te |
|---|---|---|---|
| dec. 10. | **0. Sürgős SQL** | kész | kész |
| dec. 10. | **1. Javítások** (4.1) | kész | kész |
| jan. 4–15. | **2. Kiadás az élesre** (6.) | előkészítés, kiadás, ellenőrzés | kb. 45 perc |
| jan. második fele | **3. A próbaüzem funkciói** (4.2) | látványterv, megvalósítás, második kiadás | kb. 15 perc |
| február | **4. Próbaüzem** 2–3 csapattal (7.) | figyelés, javítás, heti összefoglaló | kapitányok megkérése, heti 10 perc |
| február–március | **5. A nyílt indulás funkciói** (4.3) | megvalósítás, kampányszövegek | kb. 15 perc |
| március közepe | **6. Nyílt indulás** (8.) | figyelés, gyors javítások | posztok, klubok megkeresése |
| május– | **7. Szezon** (4.4) | fejlesztés a tapasztalatok alapján | ahogy belefér |

**Mikor léphetünk tovább:**

- **1 → 2:** a 4.1 minden pontja kész a teszten, az automata ellenőrzés hibátlan.
- **2 → 3:** a füstteszt (6.3) hibátlan, és 3 napig nincs szerverhiba.
- **3 → 4:** egy próbacsapat végigment a meghívás → esemény → levél → válasz úton.
- **4 → 5–6:** teljesülnek a próbaüzem mércéi (7.), és nincs nyitott súlyos hiba.

Ha valamelyik szakasz csúszik, a nyílt indulás (6.) tolódik, a próbaüzem nem maradhat ki.

## 3. Döntések

**Ehhez kell a válaszod:**

- [x] **Munkamód:** a `test` ágra Claude külön kérdés nélkül commitolhat és pusholhat (december 10.). A `main` ághoz és az éles adatbázishoz továbbra is minden alkalommal a jóváhagyásod kell.
- [x] **Vezérlőpultok:** a sürgős SQL-t és a teszt beállításait Claude a te Chrome-odban végezte el (december 10.). Így kapcsolódik: a VS Code-ban írd be, hogy `@browser`.
- [ ] **Látványterv:** jó így a próbaüzem három funkciója (4.2)? Ha igen, Claude megépíti a teszten.
- [ ] **Próbacsapatok:** melyik 2–3 kapitányt kérjük meg februárra? Januárig ráér.
- [ ] **Jogász:** átnézeti-e valaki az ÁSZF-et és az adatkezelési tájékoztatót a nyílt indulás előtt?

**Ha nem szólsz, az ajánlás szerint készül:**

| Kérdés | Ajánlás |
|---|---|
| Milyen gyakran menjen levél a csapatnak? | Napi egy összefoglaló, csak ha van újdonság. Azonnal csak a 3 napon belüli esemény változásáról vagy elmaradásáról. |
| Hogyan működjön a meghívó link? | A kapitány bemásolja a csapat csoportjába, és a belépőket egy koppintással jóváhagyja. |
| Legyen „Találkozó” időpont? | Igen, nem kötelező mezőként. |
| Legyen „Talán” válasz? | Nem. A kapitánynak az igen vagy nem segít; ha a próbaüzemben hiányzik, pótoljuk. |
| 18 év alatti születési dátum? | A regisztráció nem engedi tovább, mert a dátumot úgyis bekérjük. |
| Fizetős csomagok? | A próbaüzem végéig ingyenes marad minden (9.). |

## 4. Feladatok

Minden pont Claude feladata, ha nincs más jelölve.

### 4.1 Javítások a kiadás előtt

**Kész, kint van a teszten:**

- [x] **Elutasítás:** a kapitány elutasíthat, és vissza is vonhatja; a jelentkező levelet kap.
- [x] **Lemondás:** az elfogadott jelentkező a „Mégsem tudok menni” gombbal lemondhatja. Lekerül az eseményről, és a kapitány levelet kap.
- [x] **Csapatba vétel beleegyezéssel:** az elfogadott jelentkező és a korábbi tag is meghívót kap.
- [x] **Megerősítő és jelszó-visszaállító levél:** a link bármelyik eszközön működik. Korábban hibát adott annak, aki gépen regisztrált, de telefonon nyitotta meg a levelet.
- [x] **Regisztráció:** foglalt e-mail-cím jelzése, magyar hibaüzenetek, 18 év alatti születési dátum elutasítása, profilkép nélkül.
- [x] **Fióktörlés:** a korábbi képek, a visszajelzések és a függő meghívók is törlődnek.
- [x] **Levelek:** napi keret fiókonként; új meghívó levél, szövegként is linkkel; a vendég nem látja a csapat címeit.
- [x] **Next.js 16.5.1** és a többi csomag, biztonsági fejlécek.
- [x] **GitHub Actions:** minden pusholás után típusellenőrzés, tesztek és build.
- [x] **Próba egy paranccsal:** `node scripts/check-flows.mjs https://test.matrozkereso.com`. Ideiglenes fiókokkal végigmegy a jelentkezés, a csapat és a fióktörlés lépésein, majd takarít.
- [x] **Egyetlen SQL fájl** adatbázisonként: `node scripts/build-rollout-sql.mjs eles` vagy `teszt`. Az éles csomag egy ideiglenes adatbázison, az éles november végi állapotából indulva hibátlanul lefutott.
- [x] **Apróságok:** a versenynaptár „$undefined” rendezői, a mobilon levágott menüpont.

**Kész a vezérlőpulton (december 10.):**

- [x] Éles: a [team-invitation-grants-migration.sql](team-invitation-grants-migration.sql). Mást az élesen nem módosítottunk.
- [x] Teszt: a `teszt-csomag.sql`, a Site URL perjel nélkül, a két levélsablon és a kötelező e-mail-megerősítés.

Két fájl szándékosan csak ezen a gépen van a kiadásig, mert a repó nyilvános, és az éles adatbázis még nem kapta meg ezeket a szabályokat: `access-rules-migration.sql` és `scripts/check-flows.mjs`. A kiadás után mehetnek a repóba.

### 4.2 A próbaüzemhez kell

A látványterv december 10-én elkészült: „Próbaüzem funkciói” vászon a claude.ai-on, csak a te fiókodból nyílik meg. A megvalósítás a jóváhagyásod után indul.

- [ ] **E-mail a csapatnak.** Az új, módosult vagy lemondott eseményt most csak az látja, aki megnyitja az oldalt.
  - Napi összefoglaló: új események, változások, válaszra váró események.
  - Azonnali levél, ha egy 3 napon belüli esemény változik vagy elmarad.
  - Emlékeztető a nem válaszolóknak 7 és 2 nappal az esemény előtt.
  - A levél „Megyek / Nem megyek” gombja személyre szóló link, belépés nélkül működik. A választ a megnyíló oldal menti, hogy egy levélszűrő ne válaszolhasson a tag helyett.
  - Kikapcsolható a profilban és a levél aljáról; az adatkezelési tájékoztatóba is bekerül.
- [ ] **Meghívó link a csapatnak.** Most tagonként kell e-mail-címet beírni.
  - A link 30 napig él, és bármikor kikapcsolható.
  - A belépőt a kapitány hagyja jóvá, az elérhetőségek csak utána látszanak.
  - E-mailben egyszerre több cím is megadható.
- [ ] **Találkozó időpontja** az eseményen. Most csak dátum adható meg.
- [ ] **Csapataim, gyors javítások:**
  - lemondás gomb az esemény sorában;
  - egységes „Megyek / Nem megyek” felirat;
  - visszajelzés a válasz után;
  - az értesítésből link az eseményhez;
  - térképlink a helyszínhez;
  - az „Egyéb” címke elhagyása;
  - mobilon a tagok feljebb.
- [ ] **Súgó újraírása.** A mostani a régi gombneveket írja, a csapatokról, eseményekről és meghívókról nem szól.
- [ ] **Hibafigyelés:** a hibák saját naplótáblába kerülnek, és ha volt hiba, naponta egy levél megy róla. Külső szolgáltatás nem kell hozzá.
- [ ] **Heti automatikus mentés** egy zárt tárolóba, amíg nincs fizetős csomag.
- [ ] **Visszajelzés gomb** a próbaüzem alatt az élesen is, bejelentkezett felhasználóknak.

### 4.3 A nyílt induláshoz kell

- [ ] **A hirdetés saját oldala és „Megosztás” gomb.** A Facebookra kitett link most minden hirdetésnél ugyanazt az általános képet mutatja.
- [ ] **Hirdetés szerkesztése.** Most csak lezárni és törölni lehet.
- [ ] **Google:** a kezdőlap és a szabad helyek szövege JavaScript nélkül is látszódjon, saját lapcímmel; a hirdetések kerüljenek a sitemapbe.
- [ ] **Admin:** levél az új bejelentésekről, és statisztika a mostani üres oldal helyett (felhasználók, csapatok, válaszarány, hirdetések, jelentkezések).
- [ ] **Telefonra tehető** ikonnal, mint egy alkalmazás.
- [ ] **Versenynaptár:** a nagyhajós versenyek elöl. Most az ifjúsági és kishajós versenyek is egy listában vannak.
- [ ] **Kampányszövegek** (8.).

### 4.4 Később, a tapasztalatok alapján

- [ ] Társkapitány: más is kezelheti a csapatot.
- [ ] Ismétlődő esemény, például heti edzés.
- [ ] Hajós szerepek 2–4. fázis: matróz profil („Mit vállalnál?”) és jelentkezés posztra; poszt a csapattagoknál; a fiók-szerepkör egyszerűsítése.
- [ ] Részvételi statisztika a kapitánynak.
- [ ] E-mail-cím módosítása a profilban.
- [ ] Karbantartás: a 4200 soros kapitányi felület felbontása, a régi lint-hibák, a használatlan fájlok és a [séma mentése](supabase/rollout/schema-export.sql) a repóba.

## 5. Amit csak te tudsz megcsinálni

| Mikor | Mit | Idő |
|---|---|---|
| kiadás | Resend API-kulcs beillesztése a Supabase SMTP-beállításába | 3 perc |
| kiadás | Jóváhagyás: éles SQL és kiadás | 5 perc |
| kiadás | Füstteszt telefonon, két valódi e-mail-címmel | 20 perc |
| február | 2–3 kapitány megkérése (a szöveget megkapod) | – |
| március | Posztok és levelek kiküldése (a szöveget megkapod) | – |

## 6. Kiadás az élesre

**A sorrend kötelező: előbb az adatbázis, utána a kód.** Az új kód minden bejelentkezett kérésnél meghívja az `is_active_user` adatbázis-függvényt. Ha ez hiányzik, minden API-hívás hibával tér vissza. A migrációk után viszont a régi oldalon a hirdetés törlése nem működik, ezért a kettő egymás után, egyben történjen.

### 6.1 Előkészítés (bármikor, az élő oldalt nem érinti)

**Ellenőrizve 2026. december 10-én:**

- [x] Az éles és a teszt oldal külön Supabase projektet használ.
- [x] A matrozkereso.com átirányít a www-re, a test.matrozkereso.com él.
- [x] A teszt ki van zárva a keresőkből, a magyar 404-es oldal működik.
- [x] A Resend domain hitelesített (DKIM, DMARC), a válaszok a matrozkereso@gmail.com címre mennek.

**Supabase, éles projekt (matrozkereso), ebben a sorrendben.** A december 10-i állapot: nincs saját levélküldő, és a Site URL is rossz.

1. [ ] Authentication → Emails → SMTP Settings. Saját levélküldő nélkül a megerősítő levelet csak a projekt tagjai kapják meg, vagyis az élesen kívülálló most nem tud regisztrálni. A sablonok is csak ezután szerkeszthetők. Ugyanaz kell, mint a teszten: host `smtp.resend.com`, port `465`, felhasználó `resend`, jelszó egy Resend API-kulcs (**te**), feladó `hello@matrozkereso.com`, név `Matrózkereső`. Utána a Rate Limits alatt az óránkénti levélkorlát emelése.
2. [ ] Authentication → URL Configuration. Site URL: `https://www.matrozkereso.com`, www-vel és a végén perjel nélkül. Most `https://matrozkereso.com/` áll ott, ezzel a levelek linkje hibás lenne.
3. [ ] Authentication → Sign In / Providers: a „Confirm email” **maradjon bekapcsolva**. A meghívók védelme arra épül, hogy az e-mail-cím valóban a felhasználóé.
4. [ ] Advisors → Security Advisor: az ERROR szintű tételeket javítani kell. Három kivétel szándékos, mert csak a nyilvános adatokat adják ki: `public_profiles`, `visible_event_participant_profiles`, `public_application_counts`.

A két levélsablon ([confirmation.html](supabase/templates/confirmation.html), [recovery.html](supabase/templates/recovery.html)) csak a kiadás után kerül be (6.2, 7. lépés). Tárgyak: „E-mail cím megerősítése” és „Elfelejtett jelszó visszaállítás”.

**Vercel:**

- [ ] Environment Variables, a [.env.example](.env.example) szerint. Production: `NEXT_PUBLIC_APP_URL=https://www.matrozkereso.com`, `NEXT_PUBLIC_TEST_MODE=false`, Supabase- és Resend-kulcsok. A változás csak a következő kiadástól él.
- [ ] A Production Branch a `main`, a Web Analytics be van kapcsolva.

### 6.2 A kiadás napja

Hétköznap délelőtt, egyben, nagyjából 1 óra.

1. [ ] „Hatályos” dátum a kiadás napjára: [app/aszf/page.tsx:25](app/aszf/page.tsx#L25) és [app/adatkezelesi-tajekoztato/page.tsx:25](app/adatkezelesi-tajekoztato/page.tsx#L25).
2. [ ] Az éles projekten a [migration-status.sql](supabase/rollout/migration-status.sql). November 29-én ezek hiányoztak: 1, 20–24, 26, 27.
3. [ ] `node scripts/build-rollout-sql.mjs eles`, majd a `supabase/rollout/eles-csomag.sql` teljes tartalma az éles SQL Editorba (**a te jóváhagyásoddal**). Először mentést készít, utána sorban lefuttatja a hiányzó migrációkat. Egyetlen tranzakció: ha bármelyik lépés hibázik, semmi nem változik.
4. [ ] Az eredmény a migrációk listája: minden sor `true` vagy `null`.
5. [ ] Admin jog: `insert into public.admin_users (user_id) values ('<felhasználói azonosító>');`. Az azonosító az Authentication → Users listában van.
6. [ ] A `test` ág átvitele a `main`-re (**a te jóváhagyásoddal**). A `main`-en nincs külön commit, ütközés nem lesz. A Vercel magától kiadja.
7. [ ] A két levélsablon beállítása az élesen, ugyanúgy, mint a teszten (6.1). Előbb nem szabad, mert az `/auth/confirm` oldal a régi változatban nincs meg.
8. [ ] Gyors ellenőrzés: nincs „Tesztüzem” sáv, a robots.txt és a sitemap.xml az éles címeket adja.
9. [ ] Füstteszt (6.3).
10. [ ] A mintahirdetések és a próbafiókok törlése.

### 6.3 Füstteszt az élesen

Géppel, amit lehet; telefonon, két valódi e-mail-címmel (**te**):

- [ ] Regisztráció: megjön a megerősítő és az üdvözlő levél, a link működik.
- [ ] Jelszó-visszaállítás.
- [ ] Kapitány: hajó képpel, esemény, hirdetés, csapatmeghívó.
- [ ] Csapattag: a meghívó elfogadása, válasz egy eseményre, Csapataim.
- [ ] Jelentkezés: a kapitány levelet kap; elfogadás, elutasítás és lemondás is működik.
- [ ] Üzenet a résztvevőknek: megérkezik, és a válasz a kapitányhoz megy.
- [ ] Admin oldal, fióktörlés egy próbafiókkal.

### 6.4 Ha baj van

- **Hibás kód:** Vercel → Deployments → az előző éles kiadás → Instant Rollback. Az adatbázist nem kell visszaállítani. A javított változatot utána kézzel kell élesre tenni (Promote to Production).
- **Elrontott adat:** a mentés a `mentes_elesites` sémában van, táblánként. A visszatöltést Claude írja meg, kézzel ne próbáld.

### 6.5 A kiadás után

- [ ] 3 napig naponta hibaellenőrzés (Claude).
- [ ] Facebook Sharing Debugger: „Scrape Again” a www.matrozkereso.com-ra.
- [ ] Két hét múlva a mentés törlése: `drop schema mentes_elesites cascade;`. A törölt fiókok adatai nem maradhatnak meg benne.

Minden későbbi kiadás: munka a `test` ágon, új migráció előbb az élesen, majd `test` → `main`.

## 7. Próbaüzem (február, 4 hét)

**Kik:** 2–3 kapitány a teljes csapatával, nagyjából 20–30 ember. Olyan csapat kell, amelyik 2027-ben versenyez, és most csoportban vagy telefonon szervez.

**Mit kérünk tőlük:** a kapitány felveszi a hajót, meghívja a csapatot, és a versenynaptárból beteszi a tavaszi eseményeket. A tagok válaszolnak.

| Mit mérünk | Cél |
|---|---|
| A meghívottak közül ennyien lépnek be egy héten belül | 70% |
| Egy eseményre ennyien válaszolnak 5 napon belül | 70% |
| A kapitányok a próbaüzem után is ezt használnák | legalább 2-ből 2 vagy 3-ból 2 |
| Nyitott súlyos hiba a végén | 0 |

**Hetente:** Claude összefoglalót készít a számokról, a hibákról és a visszajelzésekről, legfeljebb három kérdéssel. Neked ez 10 perc.

**Ha nem teljesül:** a nyílt indulás előtt kiderítjük az okát (nem jön meg a levél, nem értik a lépést, nincs rá szükség), és azt javítjuk.

## 8. Nyílt indulás (március közepe)

1. **Tartalom előbb:** a próbacsapatok adják fel a szabad helyeiket, hogy az első látogató ne üres oldalt lásson. Cél: legalább 10 valódi hirdetés.
2. **Hol szólunk:**
   - vitorlás Facebook-csoportok, hirdetésenként a saját oldal linkjével;
   - vitorlás klubok és kikötők levélben;
   - a próbacsapatok saját köre.
3. **Claude elkészíti:** a Facebook-posztokat, a klubokhoz szóló levelet, egy rövid útmutatót kapitányoknak, és a Google Search Console beállításának lépéseit.
4. **Az első két hét:** naponta hibaellenőrzés, a bejelentések 24 órán belüli elbírálása.

## 9. Üzemeltetés és költség

| Szolgáltatás | Ingyenes csomag | Mikor kell fizetős | Ára kb. |
|---|---|---|---|
| Supabase | nincs mentés, egy hét tétlenség után leáll | a nyílt induláskor | 25 USD/hó; ha a teszt is ugyanabban a szervezetben van, 35 |
| Resend | napi 100, havi 3000 levél | ha a napi levélszám tartósan 80 fölött van | 20 USD/hó |
| Vercel | napi egy időzített futás, 1 óráig őrzött napló | ha az oldal bevételt hoz, vagy a korlátok szűkek | 20 USD/hó |

- A próbaüzem 30 fővel belefér az ingyenes csomagokba.
- Ha egy Supabase projekt „Paused” állapotban van, a „Restore project” gombbal indítható újra.
- A GitHub repó nyilvános. Titok nincs benne, de a nyílt indulás előtt érdemes priváttá tenni. Előtte ki kell próbálni, mert a Vercel ingyenes csomagja privát repónál letilthatja a kiadást, ha a commit nem a tulajdonosé.

## 10. Kockázatok

| Kockázat | Mit teszünk |
|---|---|
| Üres oldal az induláskor | Előbb csapatok, utána hirdetések; nyílt indulás csak legalább 10 hirdetéssel |
| A csapat marad a régi csoportjában | Meghívó link és levél, hogy ne kelljen külön megnyitni az oldalt |
| Spambe kerülő levelek | Hitelesített domain, kevés levél, leiratkozás; a próbaüzemben külön figyeljük |
| Kevés idő a projektre | Claude viszi a feladatokat, neked szakaszonként egy összefoglaló és legfeljebb három kérdés jut |
| Adatvesztés az ingyenes csomagon | Mentés minden éles SQL előtt, heti mentés a próbaüzemtől, Pro csomag a nyílt induláskor |
