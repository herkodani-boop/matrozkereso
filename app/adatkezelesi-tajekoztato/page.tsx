import type { ReactNode } from "react"
import Link from "next/link"
import { SiteFooter } from "@/components/site-footer"

export const metadata = {
  title: "Adatkezelési Tájékoztató | Matrózkereső",
  description: "A Matrózkereső platform adatkezelési tájékoztatója.",
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 space-y-3 text-sm leading-6 text-foreground">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export default function PrivacyNoticePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <article className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Adatkezelési Tájékoztató</h1>
          <p className="mt-2 text-sm text-muted-foreground">Hatályos: 2026.12.22.</p>
          <p className="mt-6 text-sm leading-6 text-foreground">
            Ez a tájékoztató leírja, milyen személyes adatokat kezelünk a Matrózkereső (www.matrozkereso.com, a
            továbbiakban: Platform) használata során, mire használjuk őket, ki láthatja őket, meddig őrizzük őket, és
            milyen jogaid vannak.
          </p>

          <Section title="1. Az adatkezelő">
            <div className="space-y-1">
              <p>Herkó Dániel egyéni vállalkozó</p>
              <p>Nyilvántartási szám: 58237485</p>
              <p>Székhely: 1137 Budapest XIII., Angyalföldi út 5.</p>
              <p>Adószám: 43925346-1-41</p>
              <p>E-mail: matrozkereso@gmail.com</p>
            </div>
          </Section>

          <Section title="2. Kik használhatják a Platformot">
            <p>
              A Platformnak nincs korhatára. 18 év alatti felhasználó a szülője vagy más törvényes képviselője
              beleegyezésével regisztrálhat és használhatja a Platformot.
            </p>
          </Section>

          <Section title="3. Milyen adatokat kezelünk">
            <ul className="list-disc space-y-1 pl-6">
              <li>
                Fiókadatok: név, e-mail-cím, jelszó (titkosítva tároljuk, mi sem látjuk), telefonszám, születési dátum,
                tapasztalati szint, profilkép.
              </li>
              <li>
                Ha Google- vagy Facebook-fiókkal lépsz be: a szolgáltatótól a nevedet, az e-mail-címedet és a profilképedet
                kapjuk meg, a jelszavadat nem. Mást nem kérünk le (például ismerősöket vagy bejegyzéseket), és a nevedben
                semmit nem teszünk közzé. A profilképet a saját tárolónkba másoljuk. A telefonszámodat, a születési dátumodat
                és a tapasztalati szintedet ilyenkor a belépés után kérjük be.
              </li>
              <li>
                Ha Apple-fiókkal lépsz be (iPhone-on): az Apple-től a nevedet és az e-mail-címedet kapjuk meg; ha az Apple
                „E-mail-cím elrejtése” funkcióját választod, az Apple rejtett címét, amelyre a leveleink továbbítódnak.
                A jelszavadat nem kapjuk meg. Hogy a fiókod törlésekor a hozzáférést az Apple-nél is visszavonhassuk, a
                belépéskor az Apple-től kapott frissítési azonosítót és az Apple-fiókod azonosítóját is tároljuk.
              </li>
              <li>
                Telefonos alkalmazás (Matrózkereső az App Store-ban és a Google Playen): ha engedélyezed az értesítéseket,
                a telefonod értesítési azonosítóját (Firebase Cloud Messaging azonosító), a telefon rendszerét (Android vagy
                iPhone), az app változatát és az utolsó használat idejét, valamint azt, hogy melyik értesítést küldtük el
                neked. Az alkalmazás nem kér hozzáférést a névjegyeidhez, a helyadatodhoz, a kamerádhoz vagy a
                mikrofonodhoz; a képet (profilkép, hajókép) a telefon képválasztójából te választod ki.
              </li>
              <li>
                Hajó és szervezés: a hajó neve, típusa, kikötője, fényképe és létszáma; az események (cím, típus, időpont,
                találkozó, helyszín, kapitányi megjegyzés); a hirdetések (cím, helyszín, időpont, keresett posztok és létszám,
                kapitányi megjegyzés).
              </li>
              <li>
                Jelentkezések: a jelentkezés időpontja és állapota (elbírálás alatt, elfogadva, elutasítva), a döntés
                időpontja, a jelentkezéshez írt üzenet, az alkalom napja és helyszíne, ahogyan arról legutóbb tudtál (ebből
                derül ki, ha változásról kell írnunk), valamint a kapitány elérhetősége, ha megosztja. Ha belépés előtt
                kezdesz jelentkezni, a beírt szöveget a küldésig a böngésződ, regisztrációnál a fiókod is megőrzi.
              </li>
              <li>
                Csapatok és részvétel: a meghívó adatai (a meghívott e-mail-címe és neve), a csapat meghívó linkjéről
                küldött felvételi kérés és a kapitány döntése, a csapattagság (poszt, csatlakozás ideje), az eseményekre
                adott válaszok (megyek, nem megyek), a lemondás, a kilépés és az eltávolítás ténye.
              </li>
              <li>
                Levelek a csapataidról: kéred-e a napi összefoglalót és a sürgős változásokról szóló levelet, valamint az
                események változásainak naplója (mi változott, és lemondáskor kiket érint), amelyből a levelek összeállnak.
              </li>
              <li>
                Értesítés szabad helyről: ha kéred, hogy szóljunk, amikor hozzád illő új szabad hely jelenik meg, a
                feltétel (posztok, egy alkalomra vagy egész szezonra), a kérés ideje és az utolsó levél ideje. A szintet a
                profilodból vesszük.
              </li>
              <li>Bejelentés és letiltás: kit jelentettél be vagy tiltottál le, a bejelentés oka és megjegyzése.</li>
              <li>
                Értesítések: a Platformon belüli értesítések (például új vagy lemondott esemény, döntés egy
                jelentkezésről, csapatmeghívó) és az értesítések legutóbbi megnézésének ideje; a telefonos alkalmazásban
                ugyanezekről a telefonra küldött (push) értesítések, ha engedélyezted őket. A Profilom › Értesítések alatt
                a telefonos értesítést bármikor kikapcsolhatod.
              </li>
              <li>
                Bejelentések és moderálás: egy hirdetésre tett bejelentés (ki tette, melyik hirdetésre, milyen okból, és
                mi lett az elbírálás eredménye); tiltás vagy adminisztrátori törlés ténye, időpontja és oka.
              </li>
              <li>
                Technikai adatok: a bejelentkezési munkamenet, biztonsági és hibanaplók (például IP-cím, időpont, böngésző
                típusa; a saját hibanaplónkban az e-mail-címeket és a telefonszámokat kitakarjuk), az általad küldött
                visszajelzés, az oldalról indított leveleid száma és ideje (a napi korláthoz), valamint süti nélküli, összesített
                látogatottsági statisztika.
              </li>
            </ul>
          </Section>

          <Section title="4. Ki mit lát a Platformon">
            <ul className="list-disc space-y-1 pl-6">
              <li>
                Bárki, bejelentkezés nélkül is: az aktív hirdetések adatait, a hirdető hajó nevét, típusát, kikötőjét és
                képét, valamint a kapitány keresztnevét. A lezárt vagy lejárt hirdetés linkjén már csak a címe, az
                időpontja, a helyszíne, valamint a hajó neve és képe látszik.
              </li>
              <li>
                A kapitány, akinek a hirdetésére jelentkezel: a nevedet, profilképedet, életkorodat (a születési dátumodból
                számolva), tapasztalati szintedet és a jelentkezési üzenetedet. A telefonszámodat és az e-mail-címedet csak
                akkor kapja meg, ha elfogadja a jelentkezésedet.
              </li>
              <li>
                Ha a kapitány elfogadja a jelentkezésedet, és megosztja az elérhetőségét: te megkapod a kapitány nevét,
                e-mail-címét és telefonszámát. Ha az elfogadást visszavonja, a Platform a jelentkezés alapján már nem mutatja
                egymás elérhetőségét.
              </li>
              <li>
                Egy csapat tagjai, a kapitánnyal együtt: egymás nevét, profilképét, posztját, telefonszámát és
                e-mail-címét, valamint azt, ki jön a csapat eseményeire. A meghívó elfogadásakor erről a Platform is
                tájékoztat.
              </li>
              <li>
                A kapitány a saját csapatában: a tagok és a függő meghívók adatait, és az eseményekre adott válaszokat. Ha
                lemondasz egy eseményt, amire már igent mondtál, erről a neveddel és az elérhetőségeddel levelet is kap.
              </li>
              <li>
                Akinél megvan egy csapat meghívó linkje, bejelentkezés nélkül is: a hajó nevét, típusát, kikötőjét és képét, a
                kapitány keresztnevét, a csapat létszámát és a két következő eseményt. Ha ezen a linken kéred a
                felvételedet, a kapitány a nevedet, profilképedet és tapasztalati szintedet látja; egymás elérhetőségét
                csak a jóváhagyás után látjátok.
              </li>
              <li>
                A csapatleveleid „Megyek” és „Nem megyek” gombja személyre szóló link, amely belépés nélkül működik. Aki
                megkapja tőled a levelet, a nevedben válaszolhat a levélben szereplő és a még megválaszolatlan
                eseményeidre, és látja ezek adatait, valamint a résztvevők keresztnevét és profilképét. Elérhetőséget ezen
                az úton sem lát.
              </li>
              <li>
                Ha változik egy alkalom, amire jelentkeztél, a levél „Így nem tudok menni” gombja is személyre szóló link.
                Aki megkapja tőled a levelet, visszavonhatja vele ezt az egy jelentkezésedet.
              </li>
              <li>Az adminisztrátorok: a Platform üzemeltetéséhez és moderálásához szükséges adatokat.</li>
            </ul>
            <p>
              A Platformon keresztül megismert elérhetőséget csak a közös vitorlázással kapcsolatos kapcsolattartásra
              szabad használni (lásd az ÁSZF-et).
            </p>
          </Section>

          <Section title="5. Az adatkezelés céljai és jogalapjai">
            <ul className="list-disc space-y-1 pl-6">
              <li>
                Fiók, profil, hirdetések, jelentkezések, csapatok, események, értesítések és rendszerlevelek: a szolgáltatás
                nyújtása, vagyis a veled kötött szerződés teljesítése (GDPR 6. cikk (1) b) pont).
              </li>
              <li>
                A telefonos (push) értesítések a szolgáltatás részei, és csak akkor mennek, ha az engedélyt a telefonodon
                megadtad és az értesítést nem kapcsoltad ki a Profilom oldalon. Reklámot nem küldünk velük.
              </li>
              <li>
                A csapataid eseményeiről szóló levelek (napi összefoglaló, sürgős változás) is a szolgáltatás részei, de a
                Profilom oldalon és a levelek aljáról bármikor kikapcsolhatod őket. Reklámlevelet nem küldünk.
              </li>
              <li>
                A szabad helyekről szóló heti levél is a szolgáltatás része: csak akkor küldjük, ha kérted, és a levélből
                egy kattintással vagy a Profilom oldalon bármikor leállíthatod.
              </li>
              <li>
                A Platform biztonsága, a visszaélések megelőzése, a bejelentések kezelése, a moderálás és a hibakeresés:
                jogos érdek (GDPR 6. cikk (1) f) pont).
              </li>
              <li>A visszaélések kezelése és a Felhasználók védelme (bejelentés és letiltás): jogos érdek (GDPR 6. cikk (1) f) pont).</li>
              <li>
                Összesített, süti nélküli látogatottsági statisztika a Platform fejlesztéséhez: jogos érdek (GDPR 6. cikk
                (1) f) pont).
              </li>
              <li>Kapcsolattartás és panaszkezelés: szerződés teljesítése és jogos érdek (GDPR 6. cikk (1) b) és f) pont).</li>
              <li>Jogszabályi kötelezettségek teljesítése: jogi kötelezettség (GDPR 6. cikk (1) c) pont).</li>
            </ul>
            <p>Automatizált döntéshozatalt és profilalkotást nem végzünk.</p>
          </Section>

          <Section title="6. Meddig őrizzük az adatokat">
            <ul className="list-disc space-y-1 pl-6">
              <li>
                A fiókadatokat a fiók törléséig. A fiókodat a Profilom oldalon bármikor törölheted: ekkor a profilod, a
                profilképed, a hajóid (képeikkel és eseményeikkel), a hirdetéseid, a jelentkezéseid, a csapattagságaid és
                az eseményekre adott válaszaid azonnal törlődnek. A zárt biztonsági mentésekből legfeljebb 14 nap múlva
                tűnnek el; ezeket csak adatvesztés esetén használjuk.
              </li>
              <li>
                Ha a hajódat törlöd, de a fiókodat nem, a hajó adatait, képét, csapatát, eseményeit és hirdetéseit rejtve
                őrizzük a fiókod törléséig, hogy a tévedésből törölt hajót kérésedre visszaállíthassuk. Ha azt szeretnéd,
                hogy hamarabb véglegesen töröljük, írj nekünk.
              </li>
              <li>A lejárt vagy lezárt hirdetéseket a fiók törléséig őrizzük, hogy a kapitány visszanézhesse őket.</li>
              <li>Az értesítéseket a fiók törléséig őrizzük; a Platform az elmúlt két hét értesítéseit mutatja.</li>
              <li>A szabad hely értesítést a leállításáig vagy a fiók törléséig őrizzük.</li>
              <li>A felhasználó bejelentését az elbírálása után egy évig, a letiltást a feloldásáig vagy a fiók törléséig őrizzük.</li>
              <li>
                A bejelentéseket, a moderálási döntéseket, valamint a tiltott vagy adminisztrátor által törölt fiókok és
                tartalmak adatait rejtve, addig őrizzük, amíg a visszaélés kivizsgálásához, megismétlődésének
                megakadályozásához vagy jogi igény érvényesítéséhez szükséges.
              </li>
              <li>
                Az események változásainak naplóját és a saját hibanaplónkat 30 napig, a kiküldött levelek számáról vezetett
                naplót és az elküldött telefonos értesítések naplóját 90 napig őrizzük.
              </li>
              <li>
                A telefon értesítési azonosítóját addig őrizzük, amíg az alkalmazásban be vagy lépve: kijelentkezéskor, a fiók
                törlésekor vagy ha a Firebase érvénytelennek jelzi, törlődik; ha az értesítést kikapcsolod, nem küldünk rá. Az Apple-tól kapott frissítési azonosítót a fiók
                törléséig őrizzük; a fiók törlésekor előbb visszavonjuk az Apple-nél a hozzáférést, majd töröljük.
              </li>
              <li>
                A visszajelzéseidet, a rájuk írt válaszvázlatot és az elküldött választ a fiók törléséig őrizzük, hogy egy
                visszatérő kérdésnél lássuk az előzményeket.
              </li>
              <li>A szolgáltatóink biztonsági naplóit csak a biztonság és a hibakeresés érdekében, az ehhez szükséges ideig őrizzük.</li>
            </ul>
          </Section>

          <Section title="7. Adatfeldolgozók">
            <p>
              A Platform működtetéséhez az alábbi szolgáltatókat vesszük igénybe. Ők az adatokat csak a megbízásunkból, a
              szolgáltatás nyújtásához kezelik.
            </p>
            <ul className="list-disc space-y-1 pl-6">
              <li>Supabase Inc. (supabase.com): adatbázis, felhasználói fiókok és bejelentkezés, fájltárolás (profilképek, hajóképek).</li>
              <li>
                Vercel Inc. (440 N Barranca Ave #4133, Covina, CA 91723, USA; vercel.com): a weboldal tárhelye és
                üzemeltetése, valamint az összesített látogatottsági statisztika.
              </li>
              <li>
                Google LLC / Google Ireland Limited (Firebase Cloud Messaging, firebase.google.com): a telefonos értesítések
                kézbesítése. Ehhez megkapja a telefon értesítési azonosítóját és az értesítés szövegét. Az iPhone-ra szánt
                értesítések az Apple értesítési szolgáltatásán (APNs) keresztül érkeznek. A Firebase mérőszolgáltatását
                (Analytics) nem használjuk.
              </li>
              <li>Resend Inc. (resend.com): rendszerlevelek küldése (például regisztráció, jelentkezés, csapatmeghívó, a csapatod eseményei).</li>
              <li>Forward Email LLC (forwardemail.net): a hello@matrozkereso.com címre küldött levelek (például egy rendszerlevélre adott válasz) továbbítása a postafiókunkba.</li>
              <li>
                Anthropic PBC (anthropic.com): mesterséges intelligencia (Claude), amely a Visszajelzés gombbal küldött
                üzenetedre válaszvázlatot ír, és az üzemeltetőnek szóló jelentéseket összefoglalja. Ehhez megkapja az
                üzenetedet, a korábbi visszajelzéseidet és a fiókod néhány összesített adatát (például hogy kapitány vagy-e,
                van-e hajód, hány hirdetésed és jelentkezésed van). A nevedet, az e-mail-címedet és a telefonszámodat nem
                kapja meg. A vázlatot az üzemeltető átnézi, és ő dönt az elküldéséről. Ugyancsak Claude ellenőrzi a
                nyilvános szövegeidet (hirdetés, hajó, esemény, profilnév) és a feltöltött képeidet (profilkép, hajókép),
                hogy nincs-e bennük trágár, sértő, csaló vagy nem odaillő tartalom; ehhez csak magát a szöveget vagy képet
                kapja meg. A gyanús tartalomról ember dönt. A Matrózkereső Facebook-oldalára szánt posztvázlatokhoz Claude a
                nyilvános hirdetések adatait (cím, hajó neve és típusa, helyszín, időpont, link) és összesített számokat
                kap, nevet és elérhetőséget nem; a posztot az üzemeltető hagyja jóvá. Az Anthropic az adatokat nem
                használja a saját modelljei tanítására.
              </li>
            </ul>
            <p>
              A Google-, Apple- vagy Facebook-belépést a Google Ireland Limited, az Apple Distribution International Ltd., illetve
              a Meta Platforms Ireland Limited végzi, a saját adatkezelési tájékoztatója szerint; ők nem a megbízásunkból
              kezelik az adataidat. A Matrózkereső hozzáférését a Google-, Apple- vagy Facebook-fiókod beállításaiban
              bármikor visszavonhatod (az Apple-nél: Beállítások › Apple-fiók › Bejelentkezés és biztonság › Bejelentkezés
              Apple-fiókkal).
            </p>
            <p>
              Ezek a szolgáltatók az Európai Unión kívül, az Egyesült Államokban is kezelhetnek adatot. Ilyenkor az
              adattovábbítás megfelelő garanciák mellett történik, például az Európai Bizottság általános szerződési
              feltételei vagy az EU–USA adatvédelmi keretrendszer alapján.
            </p>
            <p>
              Az események időjárás-előrejelzéséhez az esemény helyszínének nevét (személyes adatot nem) az Open-Meteo
              nyilvános szolgáltatásának küldjük el. A „Térkép” link a Google Térképet nyitja meg az esemény helyszínével;
              ott a Google adatkezelési szabályai érvényesek.
            </p>
          </Section>

          <Section title="8. Sütik és a böngészőben tárolt adatok">
            <p>
              Csak a működéshez szükséges sütiket és böngészőben tárolt adatokat használunk: a bejelentkezés megőrzését,
              valamint néhány kényelmi beállítást (például az elrejtett elutasított jelentkezéseket, vagy azt, hogy belépés
              után folytassuk a megkezdett csatlakozást). Hirdetési vagy követő
              sütit nem használunk, a látogatottsági statisztika süti nélkül, név nélkül, összesítve mér. Ezért a sütikhez
              nem kérünk külön hozzájárulást.
            </p>
          </Section>

          <Section title="9. Az adatok biztonsága">
            <p>
              Az adatokat titkosított kapcsolaton (HTTPS) keresztül továbbítjuk, a jelszavakat visszafejthetetlen formában
              tároljuk. Az adatbázisban szabályok biztosítják, hogy mindenki csak azt az adatot érje el, amelyhez joga van,
              és az adminisztrátori hozzáférés néhány személyre korlátozott.
            </p>
          </Section>

          <Section title="10. Jogaid">
            <ul className="list-disc space-y-1 pl-6">
              <li>Hozzáférés: tájékoztatást kérhetsz arról, milyen adatot kezelünk rólad.</li>
              <li>Helyesbítés: az adataidat a Profilom oldalon magad is javíthatod.</li>
              <li id="adatok-torlese" className="scroll-mt-24">
                Törlés: a fiókodat a Profilom oldal alján, a Fiók törlése gombbal magad is törölheted; ezzel a profilod, a
                hajód, az eseményeid, a jelentkezéseid és a képeid is törlődnek. Ha Google-, Apple- vagy
                Facebook-fiókkal regisztráltál, a hozzáférést a fiókod beállításaiban is visszavonhatod; az Apple-hozzáférést
                a fiók törlésekor mi is visszavonjuk. Ha nem tudsz belépni, írj a
                matrozkereso@gmail.com címre, és töröljük helyetted.
              </li>
              <li>Korlátozás és tiltakozás: kérheted az adatkezelés korlátozását, és tiltakozhatsz a jogos érdeken alapuló adatkezelés ellen.</li>
              <li>Adathordozhatóság: kérheted az általad megadott adatok géppel olvasható formában történő kiadását.</li>
            </ul>
            <p>
              Kérésedet a matrozkereso@gmail.com címre küldheted. Indokolatlan késedelem nélkül, de legkésőbb egy hónapon
              belül válaszolunk; ez szükség esetén két hónappal meghosszabbítható, amiről értesítünk.
            </p>
          </Section>

          <Section title="11. Jogorvoslat">
            <p>
              Ha úgy érzed, hogy megsértettük az adatvédelmi jogaidat, először írj nekünk. Panaszt tehetsz a Nemzeti
              Adatvédelmi és Információszabadság Hatóságnál (NAIH; 1055 Budapest, Falk Miksa utca 9–11.; levelezési cím:
              1363 Budapest, Pf. 9.; ugyfelszolgalat@naih.hu; naih.hu), és bírósághoz is fordulhatsz. A pert a lakóhelyed
              vagy tartózkodási helyed szerinti törvényszék előtt is megindíthatod.
            </p>
          </Section>

          <Section title="12. A tájékoztató módosítása">
            <p>
              A tájékoztatót módosíthatjuk; a hatályos változat mindig ezen az oldalon olvasható. Lényeges változásról a
              Platformon vagy e-mailben előre értesítünk. A Platform használatának feltételei az{" "}
              <Link href="/aszf" className="font-medium text-brand-ink underline underline-offset-4">
                ÁSZF-ben
              </Link>{" "}
              olvashatók.
            </p>
          </Section>
        </article>
      </main>
      <SiteFooter />
    </div>
  )
}
