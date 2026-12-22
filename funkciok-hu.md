# Az oldal funkciói

Ez az oldal egy magyar nagyhajós vitorlázó közösséghez készült crew-matching és legénységtoborzó platform. Az alábbi funkciókat tudja:

## Fő cél

- Hajótulajdonosok és kapitányok legénységet kereshetnek a hajójukra.
- Vitorlázók szabad helyeket böngészhetnek, majd jelentkezhetnek a nekik megfelelő hajókra.
- A rendszer támogatja az egyszeri versenyeket és a szezonális, hosszabb távú csapatokat is.

## Nyitóoldal

A kezdőlap három változatban jelenik meg:

- **Vendégnek** (bejelentkezés nélkül):
  - hős rész két úttal: „Szabad helyek böngészése” és „Legénységet keresek”;
  - a szabad helyek és hajók aktuális száma;
  - friss hirdetések;
  - „Hogyan működik?” matróz- és kapitánylépésekkel;
  - regisztrációs felhívás.
- **Matróznak** (bejelentkezett, saját hajó nélkül): ez egyben a „Vitorlázásaim” nézet.
  - Új felhasználónál: kezdő lépések, az „Így jutsz fel egy hajóra” magyarázat, kezdőbarát szabad helyek szerepszűrővel.
  - Függő csapatmeghívónál: a meghívó a köszöntés helyére kerül „Elfogadom” és „Most nem” gombbal. Ha több meghívó vár, egyszerre egy látszik, mellette „és még N meghívód van”.
  - A következő vitorlázás kártyája:
    - időjárás és a kapitány megjegyzése;
    - kik jönnek;
    - „Mégsem tudok menni” gomb.
  - Egyetlen időrendi, hónapokra bontott lista: minden esemény a saját állapotával (válaszra vár, megyek, nem mész), „Mind / Válaszra vár / Megyek” szűrővel.
  - Mellette a csapataid és a jelentkezéseid; több csapatnál hajónkénti színjelölés.
  - Az elfogadott jelentkezés nem jelenik meg kétszer: ha az alkalma már a csapat eseményei között van, csak az esemény látszik.
  - Aki a meghívó linkről kérte a felvételét, a kezdőlapján látja, hogy a kérése jóváhagyásra vár.
  - Ha a csapatnak nincs közelgő eseménye, a lista ezt írja ki; betöltési hibánál hibaüzenet jelenik meg, nem a kezdő lépések.
- **Kapitánynak** (akinek hajója van): a saját hajó zónája, és ha máshol is legénység, a „Más hajókon” kivonat.
  - Új hajónál kezdő lépések: csapat meghívása és az első esemény. A hirdetés nem kötelező lépés, csak ajánlásként jelenik meg.
- **Hiányos profil:** ha hiányzik a név, a telefonszám vagy a tapasztalat, egy figyelmeztető sáv jelenik meg a kezdőlap tetején.

## Csapataim

- Menüpont a fejlécben: a kapitánynak mindig, a matróznak akkor, ha legalább egy csapat tagja. A számláló a válaszra váró eseményeket mutatja.
- Csapatonként:
  - fejléc a hajó képével, a kapitány elérhetőségével („Hívás”, „E-mail”);
  - havi naptár: a saját válasz színezi az eseményt (megyek, válaszra vár, nem megyek); mobilon pöttyös rács, a napra koppintva az események;
  - közelgő események a találkozó időpontjával: ki megy a csapatból, és itt is lehet válaszolni (Megyek, Nem megyek, Mégsem tudok); a válasz után visszajelzés jön, visszavonással;
  - eseményablak: nap, találkozó, helyszín térképlinkkel, megjegyzés, időjárás, ki megy. Az értesítésekből közvetlenül ide vezet a link (`?hajo=…&esemeny=…`);
  - csapattagok szereppel és elérhetőséggel (ezt csak a csapat látja);
  - „Kilépés a csapatból”: a válaszok törlődnek, a kapitány értesítést kap (`team-leave-migration.sql`).
- Több csapatnál „Összes” nézet: közös naptár hajónkénti színnel, figyelmeztetés, ha két csapatnak ugyanarra a napra esik eseménye, és közös „Válaszra vár” lista.
- A kapitány saját csapata csak olvasható: úgy látja, ahogy a tagjai, létszámokkal; a kezelés a Hajóm oldalon marad.
- Akinek nincs csapata, magyarázatot és a szabad helyekre mutató gombot kap.

## Vitorlázásaim

- A kapitány teljes legénység-nézete más hajókon (a jelentkezésekkel együtt); a kapitányi kezdőlap „Más hajókon” részéből érhető el.

## Felhasználói szerepek

- Mancsaft / legénységi felhasználó.
- Kapitány / skipper felhasználó: akinek hajója van.
- A szerep a hajót követi: hajófelvételkor kapitány lesz, az utolsó hajó nélkül újra matróz; a tapasztalati szint megmarad. A felület a hajótulajdon alapján mutatja a kapitányi vagy a matróz nézetet.
- A matróz bármikor felveheti a hajóját: a kezdőlap „Van saját hajód?” kártyájáról, a Profilom „Kapitány is vagy?” részéből vagy a profilmenüből.

## Bejelentkezés és regisztráció

- Email és jelszavas bejelentkezés.
- Regisztráció új felhasználóknak, korhatár nélkül (18 év alatt az ÁSZF szerint a szülő beleegyezésével). A jelölőnégyzettel a felhasználó elfogadja az ÁSZF-et, és kijelenti, hogy megismerte az adatkezelési tájékoztatót. Google- vagy Facebook-fiókkal is lehet regisztrálni; ilyenkor a hiányzó adatokat a Profil kiegészítése oldal kéri be.
- Megerősítő levél: a benne lévő link bármelyik eszközön működik. A profil a megerősítéskor vagy az első belépéskor jön létre a regisztrációs adatokból; a meglévőt nem írja felül.
- Foglalt e-mail-címnél külön üzenet; a hibaüzenetek magyarul jelennek meg (`lib/auth-messages.ts`).
- A megerősítő és a jelszó-visszaállító levél sablonja a `supabase/templates` mappában van; mindkét Supabase projektben ezeket kell beállítani.
- Kapitányi regisztráció külön csapat- és hajóadatokkal.
- Profilkép a profil oldalon tölthető fel; cserekor a régi kép törlődik.
- Automatikus session-kezelés Supabase segítségével.
- Kijelentkezés a fejlécből.

## E-mail-cím módosítása

- A Profilomban adható meg az új cím. A megerősítő levél a mostani és az új címre is elmegy, a cím csak mindkét link megnyitása után változik meg (a Supabase „Secure email change” beállítása mindkét projektben be van kapcsolva).
- A függő módosítás látszik a Profilomban, a levelek újraküldhetők. A linkek az `/auth/confirm?type=email_change` oldalra visznek, egy óráig élnek.
- A megerősítés után a profil, a csapattagság, a függő meghívók az elfogadott jelentkezőknek kiadott kapitányi elérhetőség és a visszajelzések válaszcíme is az új címre vált (`supabase/migrations/email-change-sync-migration.sql`).
- Google-fiókkal a Google-belépés a módosítás után is ugyanazzal a Google-fiókkal működik.
- Levélsablon: `supabase/templates/email_change.html`, tárgy: „E-mail-cím módosításának megerősítése”.

## Jelszó-visszaállítás

- Visszaállító email küldése a regisztrált email címre.
- A recovery link ellenőrzése után a felhasználó új jelszót állíthat be.
- Supabase kódos, tokenes és hash alapú recovery linkek kezelése.
- A Supabase megerősítő URL-jét tartalmazó email link átirányítása a recovery folyamatba.
- A jelszónak legalább 8 karakter hosszúnak kell lennie, a két megadott jelszónak egyeznie kell.
- Sikeres mentés után automatikus kijelentkeztetés.

## Böngészés oldal

- Aktív hirdetések listázása.
- Szűrés az alábbiak szerint:
  - elköteleződés típusa
  - keresett pozíció (multi-select dropdown)
  - tapasztalati szint
- Rendezés a legközelebbi alkalom vagy a legfrissebb hirdetés szerint.
- A kártyán a hajó neve és képe, az esemény, a nap, a helyszín, a keresett posztok és a saját jelentkezés állapota látszik. A kártya a hirdetés saját oldalára visz, a Jelentkezés gomb rögtön az űrlapot nyitja meg.
- Visszalépéskor a lista, a szűrő és a görgetés is megmarad.
- Az első lapot a szerver rajzolja ki a vendég szemével, így JavaScript nélkül és a keresőknek is látszanak a hirdetések. A szűrés a böngészőben fut, csak a címsor változik.

## A hirdetés saját oldala

- Cím: `/hirdetes/<név>-<azonosító eleje>`. Belépés nélkül megnyílik, és a link a név változása után is él. A régi `/bongeszes?ad=…` linkek is ide visznek.
- Tartalma: a hajó képe, az alkalom, a nap, a helyszín térképlinkkel, a létszám, a posztok rövid magyarázattal, a kapitány keresztneve és üzenete. Elérhetőség és teljes név nincs rajta.
- Megosztva saját kép és cím jelenik meg („2 főt keresünk: Balatoni Évadnyitó, május 8.”). A képet a `/hirdetes/…/kep` rajzolja (`lib/listing-image.tsx`); a címében a tartalom lenyomata áll, ezért szerkesztés után a közösségi oldalak is újat kérnek.
- Jelentkezés: belépés nélkül is elkezdhető. A szöveget a böngésző őrzi, regisztrációnál a fiók is, így akkor is elmegy, ha valaki a megerősítő levelet másik eszközön nyitja meg (`components/listing/application.ts`).
- Aki már jelentkezett, az állapotát látja, és visszavonhatja; a csapattagot a Csapataim oldalra, a kapitányt a kezeléshez viszi.
- Lezárt, lejárt, elmaradt és törölt hirdetésnél megmondja, miért nem lehet jelentkezni, és más szabad helyeket ajánl. Ha elérte a jelentkezők korlátját, „már elég jelentkező van” (korlátja már csak a 2026. december 12. előtt feladott hirdetéseknek lehet; az újak korlátlanok, az adatbázis szabálya megmaradt).
- A szabálytalan hirdetés innen jelenthető (belépve).

## Jelentkezések állapota

- Elbírálás alatt: a jelentkezés visszavonható.
- Elfogadva erre az alkalomra:
  - a „Megyek” listában jelenik meg, a kapitány megosztott elérhetőségével;
  - ez nem csapattagság;
  - „Mégsem tudok menni”: a jelentkező lekerül az eseményről, és a kapitány levelet kap.
- Elutasítva („Most nem jött össze”): a jelentkező levelet kap róla. A sor elrejthető; ezt csak az adott böngésző jegyzi meg.
- Ha a kapitány visszavonja az elfogadást, a jelentkezés újra elbírálás alá kerül. A jelentkező levelet és értesítést kap róla, a csengőben „A kapitány újra elbírálja” áll. Vele együtt megszűnik a megosztott elérhetőség, az eseményen a részvétele és a még el nem fogadott csapatmeghívója; aki már csatlakozott, tag marad.
- Egy hirdetésre egy ember egyszer jelentkezhet.

## Nyitott hirdetések a főoldalon

- A legfrissebb aktív hirdetésekből válogat.
- Kihagyja a saját, a már megpályázott és a saját csapatok hajóinak hirdetéseit.
- Kártyákon mutatja a hajó képét, a helyek számát, a kezdőbarát jelölést és a keresett szerepeket.
- Gyors ugrópontot ad a böngészés oldalra.
- Bejelentkezési süti nélkül a vendég kezdőlapot a szerver rajzolja ki ezekkel együtt; belépve a vendég oldal nem villan fel.

## Kapitányi vezérlőpult

- Csak kapitány felhasználóknak érhető el.
- Megmutatja az elsődleges hajót és annak alapadatait.
- Hirdetések fül: a nyitott sorban Megosztás, Szerkesztés, Lezárás; a törlés a szerkesztő ablakban van, a korábbi hirdetéseknél a sorban.
- Szerkesztés: posztok, létszám, kezdőbarát jelölés, üzenet. Az eseményhez tartozó hirdetés neve, napja és helyszíne az eseményből jön; az önállóé itt írható át.
- A hirdetés követi az eseményét (`listing-follows-event-migration.sql`): új névnél, napnál vagy helyszínnél átíródik, törölt eseménynél lezárul.
- Hirdetésekhez érkező jelentkezők megtekintése.
- Jelentkezők elfogadása vagy elutasítása; mindkettő visszavonható.
- Elfogadásig a jelentkező neve, képe, életkora, szintje és üzenete látszik; a telefonszáma és az e-mail-címe az elfogadás után (`/api/applications/applicants`).
- Elfogadott jelentkező és korábbi tag a csapatba csak meghívóval kerülhet, amelyet neki is el kell fogadnia.
- Meghívás a csapatba (`team-links-and-mail-migration.sql`):
  - egy link az egész csapatnak (`/csatlakozas/<kód>`): 30 napig él, kikapcsolható, újra cserélhető. Aki megnyitja, belépés vagy regisztráció után kéri a felvételét;
  - a kérések a Csapat fülön „Jóváhagyásra vár” alatt: „Felveszem”, „Elutasítom”, „Mindenkit felveszek”. A kapitány levelet is kap róluk, legfeljebb háromóránként egyet;
  - e-mailben egyszerre legfeljebb 30 cím.
- Esemény: típus, versenynaptár, kezdő nap (alapból egynapos; a „Többnapos esemény” jelölő hozza elő az utolsó napot), találkozó (nem kötelező), helyszín, megjegyzés. Mentéskor kiírja, hogy a csapat mikor kap róla levelet.
- Versenynaptár: alapból a nagyhajós versenyek; a kishajós és ifjúsági versenyek (Optimist, ILCA, 420, Kalóz, Finn…) egy kapcsolóval jönnek elő, a keresés mindet nézi (`isBigBoatRace`). A hunsail.hu-ról jön, évenként legfeljebb naponta egyszer; ha nem érhető el, vagy gyanúsan kevés versenyt hoz, az esti futás mentett példánya (zárt „versenynaptar” tároló), ha az sincs, a beépített (`lib/race-calendar-store.ts`).
- Pending jelentkezések számának követése.

## Hirdetés létrehozása

- A kapitány hirdetést tud feladni a hajójához.
- Megadható:
  - cím
  - helyszín
  - kezdő nap; egy eseményre alapból egynapos, a „Többnapos esemény” jelölő hozza elő az utolsó napot (szezonnál a szezon vége mindig kötelező)
  - elköteleződés típusa
  - kit keres: „Segítő kezeket” (bárki jöhet) vagy „Konkrét posztokra”
    - posztok: Segítő legénység, Kormányos, Taktikus/navigátor, Nagyvitorla-kezelő, Orrvitorla-kezelő, Árbocnál, Orrban, plusz szabadon beírt egyéb poszt
  - hány főt keres összesen
  - kezdőbarát-e („Kezdőket is szívesen látok”)
  - rövid, opcionális kapitányi megjegyzés
- A rendszer ellenőrzi a kötelező mezőket.
- Eseményből indítva a név, a nap és a helyszín az eseményé, itt nem írható át.
- Közzététel után megjelenik a megosztható link a képével: „Megosztás” (telefonon a készülék saját megosztója) és „Link másolása”.

## Hajóadatok kezelése

- Elsődleges hajó adatai láthatók a kapitányi felületen.
- Hajó név, típus és kikötő megjelenítése.
- A hajóhoz kapcsolódó aktív hirdetések és jelentkezések kezelése.

## Profilkezelés

- Felhasználói profil mentése Supabase users táblába.
- Név, email, telefonszám, születési dátum, tapasztalati szint és avatar kezelése; a saját hajó („Kapitány is vagy?” / „Hajóm”).
- Fióktörlés a profilban: a profil, a profilkép, a hajók (képeikkel és eseményeikkel), a hirdetések, a jelentkezések, a csapattagságok és az eseményekre adott válaszok azonnal törlődnek.
- Levelek a csapatokról: a napi összefoglaló és a sürgős levél külön ki- és bekapcsolható.
- A fejlécben a bejelentkezett felhasználó adatai jelennek meg.

## Levelek a csapatnak

- Esti összefoglaló (a Vercel naponta 16 és 17 óra között indítja, UTC): új, változott és elmaradó események, és ami még válaszra vár. Csak akkor megy, ha van újdonság, vagy ha egy megválaszolatlan esemény 7, illetve 2 nap múlva lesz.
- Sürgős levél mentés után azonnal, ha az esemény 3 napon belül van, és új, változott vagy elmarad.
- Lemondás a kapitánynak (`event-withdrawals-migration.sql`, `lib/attendance-letters.ts`):
  - akkor megy levél, ha valaki előbb igent mondott, utána lemondta, kilépett a csapatból vagy törölte a fiókját; és akkor is, ha a lemondása után mégis jön;
  - 3 napon belüli eseménynél fél perccel a válasz után (a véletlen koppintás addig visszavonható), egyébként az esti összefoglalóban, a többi hírrel egy levélben;
  - benne van, hányan jönnek most, a lemondó elérhetősége és a hirdetés feladása;
  - amit a kapitány maga állít át, arról nem kap levelet; azonnali levélből naponta legfeljebb 10 mehet egy kapitánynak.
- Levél a jelentkezőknek (`lib/listing-letters.ts`):
  - ha a hirdetésük napja vagy helyszíne változik, vagy az esemény elmarad; fél perccel a mentés után, hogy a félreütött nap javítható legyen. Ami kimaradt, azt az esti futás pótolja;
  - hogy ki mit tud, azt az `applications.known_facts` őrzi: ha a kapitány visszaállítja a napot, nem megy levél;
  - aki csapattag vagy már az eseményen van, az a csapat levelét kapja, ezt nem;
  - az „Így nem tudok menni” gomb személyre szóló link (`/jelentkezes/…`), belépés nélkül működik, és külön gombnyomás kell hozzá.
- A „Megyek / Nem megyek” gomb személyre szóló, aláírt link (`/valasz/…`), belépés nélkül működik, és az esemény után lejár.
- Leiratkozás a levél aljáról (`/levelek/…`), a levelező saját gombjával vagy a profilban.
- A változásokat az `event_updates` tábla gyűjti adatbázis-triggerrel, ezért az admin felületen végzett módosítás is bekerül.

## Értesítések és állapotok

- Csengő a fejlécben minden bejelentkezett felhasználónak (az elmúlt két hét eseményei, olvasatlan-számlálóval):
  - kapitánynak: ki jön / nem jön, új jelentkező, csatlakozási kérés a meghívó linkről, új csapattag;
  - legénységnek: új esemény a csapata hajóján, módosult egy esemény, amire megy, a kapitány lemondott (törölt) egy közelgő eseményt, döntés a jelentkezéséről, csapatmeghívó, kikerült egy csapatból.
- A jelentkezési döntés idejéhez az `application-decided-at-migration.sql` futtatása kell.
- A lemondott eseményekről és a csapatból eltávolításról a `crew_notices` tábla őrzi a nyomot; ehhez a `crew-notices-migration.sql` futtatása kell.
- Ha a kapitány eltávolít valakit a csapatból, a tag közelgő eseményekre adott válaszai törlődnek, és a matróz-nézetben csak az aktív csapatok eseményei látszanak.
- A kapitányi nézetben jelzés jelenik meg az új, függőben lévő jelentkezésekről.
- Műveletekhez visszajelző üzenetek tartoznak, például sikeres jelentkezés vagy hirdetés lezárása.

## Navigáció és megjelenés

- Rögzített felső navigációval rendelkezik.
- Láblécben elérhető:
  - Súgó oldal
  - ÁSZF oldal
  - Adatkezelési tájékoztató oldal
  - kattintható kapcsolat e-mail cím
- Reszponzív kialakítás mobilra és asztali nézetre.
- Magyar 404-oldal és hibaoldal „Újrapróbálom” gombbal.
- `robots.txt` és `sitemap.xml`: élesben a nyilvános oldalak kereshetők, a teszt oldal (és minden bejelentkezéshez kötött oldal) ki van zárva a keresőkből. A sitemap óránként frissül, benne vannak a nyitott hirdetések is.
- Saját lapcím a kezdőlapon, a Szabad helyeken és a hirdetések oldalán.
- Telefonra tehető (`app/manifest.ts`, `apple-touch-icon.png`): a kezdőképernyőről alkalmazásként, böngészősáv nélkül nyílik meg.
- Kártyás, vizuálisan kiemelt felületet használ a fontos funkciókhoz.

## Adminisztráció

- Az adminisztrációs felületet csak a Supabase `admin_users` táblájában szereplő adminok érhetik el.
- A Platformkezelés a felhasználók, hirdetések, hajók és események keresésére, szűrésére, rendezésére, megtekintésére és szerkesztésére szolgál.
- Az elemek törlése soft delete; a hajó, illetve a felhasználó törlése a hozzá tartozó hirdetéseket és eseményeket is elrejti.
- A felhasználó tiltása a Supabase Auth belépést és az alkalmazás hitelesített API-/adatbázis-hozzáférését is letiltja.
- Statisztikák: a próbaüzem két mércéje a 70%-os céllal (belépés 7 napon belül az e-mailes meghívó után; válasz 5 napon belül az eseményre azoktól, akik már tagok voltak), a forgalom (felhasználók, kapitányok, csapattagok, hirdetések, jelentkezések), az elbírálatlan bejelentések, az esti futás, a hibák és a legutóbbi visszajelzések (`/api/admin/stats`, `lib/admin-stats.ts`).
- Bejelentések: a hirdetésekre érkező jelentések listája és elbírálása. Új bejelentésnél levél megy az üzemeltetőnek (`OPERATOR_REPORT_TO`, alapból a válaszcím), naponta legfeljebb 10 külön levél; az esti jelentés felsorolja az elbírálatlanokat. A levél linkje: `/admin?terulet=bejelentesek`.
- A telepítéshez az `admin-users-migration.sql`, majd az `admin-platform-migration.sql` migrációt kell futtatni a Supabase SQL Editorban.
- Az admin API-hoz a `SUPABASE_SERVICE_ROLE_KEY` csak szerveroldali környezeti változóként állítható be.

## Jogi és tájékoztató oldalak

- Külön ÁSZF oldal (18 év alatt szülői beleegyezés, csapatok szabályai, biztonság a vízen és felelősség, bejelentés és moderálás, panaszkezelés).
- Külön Adatkezelési Tájékoztató oldal (milyen adatot kezelünk, ki mit lát, jogalapok, megőrzés, adatfeldolgozók, sütik, jogok).
- Külön Súgó oldal: kezdő lépések kapitánynak és matróznak, utána kérdések témák szerint (csapat, események, hirdetés, levelek és fiók).

## Backend és adatok

- A teljes auth és adatelérés Supabase alapú.
- Kezelt adatok például:
  - users
  - boats
  - ads
  - applications
- Hirdetésekhez és jelentkezésekhez valós idejű lekérdezések és mentések tartoznak.
- Egy fiók naponta legfeljebb 80 címzettnek indíthat levelet (meghívó, üzenet, döntés); ehhez az `email-log-migration.sql` futtatása kell.
- Napi futás (`/api/cron/daily`, `lib/daily-job.ts`): összefoglaló levelek, a kapitányok értesítése, a jelentkezők elmaradt levelei, a versenynaptár mentése, mentés, a régi naplósorok törlése, üzemeltetői jelentés. Naponta egyszer fut le, a lépések egymástól függetlenek. A jelentés figyelmeztet, ha egy lépés hibára futott, vagy a versenynaptár letöltése nem sikerült, illetve gyanúsan kevés versenyt hozott. Kézzel: `node scripts/run-daily-job.mjs`.
- Napi mentés a zárt „mentesek” tárolóba, 14 napig; visszaállítás a `scripts/restore-backup.mjs` szkripttel.
- Hibanapló (`error-log-migration.sql`): a szerver és a böngésző hibái az `app_errors` táblába kerülnek, kitakart e-mail-címmel és telefonszámmal, 30 napig.
- Üzenet a résztvevőknek: a csapat közös levelet kap, a csapaton kívüli vendég külön, így nem látja a tagok címét.
- Minden pusholás után a GitHub Actions lefuttatja a típusellenőrzést, a teszteket és a buildet (`.github/workflows/ci.yml`).
- A rendszerlevelekre adott válasz a kapcsolati címre megy (`RESEND_REPLY_TO`, alapból hello@matrozkereso.com, amely a matrozkereso@gmail.com postafiókba továbbít); a kapitányi üzenetekre adott válasz a kapitányhoz.
- Élesítés: az [elesites.md](elesites.md) a lépések listája. A migrációk a `supabase/migrations` mappában vannak (a sorrendjüket a `migration-status.sql` adja), a kézi segédszkriptek a `supabase/admin` mappában. A `supabase/rollout/migration-status.sql` megmutatja, melyik migráció futott le egy adatbázison; a `supabase/rollout/schema-export.sql` a teljes sémát egy szkriptbe menti; a `supabase/rollout/backup-public-tables.sql` a migrációk előtt a public séma tábláit a `mentes_elesites` sémába másolja. A környezeti változók leírása a `.env.example` fájlban van.

## Röviden

Az oldal fő értéke, hogy egy helyen köti össze a hajókat kereső kapitányokat és a fedélzetre jelentkező vitorlázókat, miközben kezeli a regisztrációt, a bejelentkezést és a jelszó-visszaállítást, a hirdetéskezelést, a jelentkezéskezelést és a jogi tájékoztatásokat is.