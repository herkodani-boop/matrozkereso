import type { ReactNode } from "react"
import Link from "next/link"
import { SiteFooter } from "@/components/site-footer"
import { isTermsChangeInForce } from "@/lib/terms-change"

export const metadata = {
  title: "ÁSZF | Matrózkereső",
  description: "A Matrózkereső platform Általános Szerződési Feltételei.",
}

// Óránként újrarajzolva, hogy a meghirdetett módosítás a napján magától életbe lépjen (lib/terms-change.ts).
export const revalidate = 3600

// Az 5. pont második bekezdése 2027. január 8-ig, illetve attól a naptól.
const APPLICATION_TERMS_OLD =
  "Jelentkezéskor a kapitány látja a jelentkező profiladatait és elérhetőségét. A jelentkezésről a kapitány dönt, és elfogadáskor megoszthatja a saját elérhetőségét. Az elfogadás az adott alkalomra szól, nem jelent csapattagságot."
const APPLICATION_TERMS_NEW =
  "Jelentkezéskor a kapitány a jelentkező nevét, profilképét, életkorát, tapasztalati szintjét és üzenetét látja. A jelentkezésről a kapitány dönt. Ha elfogadja, megkapja a jelentkező telefonszámát és e-mail-címét, és ő is megoszthatja a sajátját. Ha az elfogadást visszavonja, a Platform a jelentkezés alapján már nem mutatja egymás elérhetőségét. Az elfogadás az adott alkalomra szól, nem jelent csapattagságot."

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 space-y-2 text-sm leading-6 text-foreground">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export default function AszfPage() {
  const changed = isTermsChangeInForce()
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <article className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Általános Szerződési Feltételek</h1>
          <p className="mt-2 text-sm text-muted-foreground">{changed ? "Hatályos: 2027.01.08." : "Hatályos: 2026.12.15."}</p>

          {changed ? null : (
            <section id="valtozas" className="mt-6 scroll-mt-24 space-y-2 rounded-xl border border-border bg-brand-soft p-4 text-sm leading-6 text-foreground sm:p-5">
              <h2 className="text-base font-semibold">Változás 2027. január 8-tól</h2>
              <p>Az 5. pont második bekezdésének új szövege:</p>
              <p className="border-l-2 border-brand-ink pl-4">{APPLICATION_TERMS_NEW}</p>
              <p>Január 7-ig a lenti szöveg érvényes.</p>
            </section>
          )}

          <Section title="1. A szolgáltató">
            <div className="space-y-1">
              <p>Herkó Dániel egyéni vállalkozó (a továbbiakban: Szolgáltató)</p>
              <p>Nyilvántartási szám: 58237485</p>
              <p>Székhely: 1137 Budapest XIII., Angyalföldi út 5.</p>
              <p>Adószám: 43925346-1-41</p>
              <p>E-mail: matrozkereso@gmail.com</p>
            </div>
            <p>
              Tárhelyszolgáltató: Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA; privacy@vercel.com;
              vercel.com
            </p>
          </Section>

          <Section title="2. Fogalmak">
            <ul className="list-disc space-y-1 pl-6">
              <li>Platform: a www.matrozkereso.com weboldal és szolgáltatásai.</li>
              <li>Felhasználó: aki a Platformon regisztrált.</li>
              <li>Kapitány: az a Felhasználó, aki hajót vett fel a Platformra, és ahhoz eseményeket, hirdetéseket, csapatot szervez.</li>
              <li>
                Csapattag: az a Felhasználó, aki elfogadta egy kapitány meghívását a hajó csapatába, vagy akinek a meghívó
                linken küldött felvételi kérését a kapitány jóváhagyta.
              </li>
              <li>Hirdetés: szabad hely meghirdetése egy alkalomra vagy egy szezonra, amelyre más Felhasználók jelentkezhetnek.</li>
              <li>Esemény: a hajó programja (verseny, edzés vagy egyéb), amelyre a csapattagok jelezhetik a részvételüket.</li>
            </ul>
          </Section>

          <Section title="3. A szolgáltatás">
            <p>
              A Platform segít a kapitányoknak és a vitorlázóknak egymásra találni és csapatot szervezni: hirdetéseket,
              jelentkezéseket, csapatokat, eseményeket, részvételi visszajelzéseket és értesítéseket kezel.
            </p>
            <p>A Platform használata jelenleg ingyenes.</p>
            <p>
              A Szolgáltató csak a felületet biztosítja. Nem szervez vitorlázást, és nem részese a Felhasználók között
              létrejövő megállapodásoknak (például a közös vitorlázásnak, a költségek megosztásának vagy a nevezésnek).
            </p>
          </Section>

          <Section title="4. Regisztráció és fiók">
            <p>
              A Platformnak nincs korhatára. A 18. életévét be nem töltött Felhasználó a Platformot a szülője vagy más
              törvényes képviselője beleegyezésével használhatja.
            </p>
            <p>A Felhasználó köteles valós adatokat megadni és azokat naprakészen tartani. Egy személy egy fiókot használhat.</p>
            <p>A fiókhoz tartozó hozzáférési adatok titokban tartásáért a Felhasználó felel.</p>
            <p>
              A Felhasználó a fiókját a Profilom oldalon bármikor törölheti. A törléssel az adatai a Platformról törlődnek,
              az adatkezelési tájékoztatóban leírtak szerint.
            </p>
          </Section>

          <Section title="5. Hirdetések, jelentkezések és csapatok">
            <p>A hirdetések és az események adatainak valósnak és pontosnak kell lenniük.</p>
            <p>{changed ? APPLICATION_TERMS_NEW : APPLICATION_TERMS_OLD}</p>
            <p>
              Csapatba a kapitány meghívással, vagy a meghívó linkjén érkezett kérés jóváhagyásával vehet fel tagot. A csapattagok látják egymás nevét, posztját és elérhetőségét,
              valamint az eseményekre adott válaszokat. A csapattag bármikor kiléphet a csapatból, és a kapitány bármikor
              eltávolíthat egy tagot.
            </p>
            <p>
              A Platformon megismert elérhetőséget csak a közös vitorlázással kapcsolatos kapcsolattartásra szabad használni.
              Tilos más célra (például reklámra) felhasználni vagy másnak továbbadni.
            </p>
          </Section>

          <Section title="6. Biztonság a vízen és felelősség">
            <p>A vitorlázás kockázatos tevékenység. Mindenki a saját felelősségére vesz részt egy eseményen.</p>
            <p>
              A hajó biztonságos üzemeltetéséért a kapitány felel: a jogszabályok szerinti képesítésért, a hajó műszaki
              állapotáért, a kötelező felszerelésekért és biztosításokért, valamint azért, hogy az időjárás ismeretében
              döntsön az indulásról.
            </p>
            <p>
              A Szolgáltató nem ellenőrzi a Felhasználók képesítését, tapasztalatát és személyazonosságát, sem a hajók
              állapotát, felszereltségét és biztosítását. Ezekről a Felhasználók egymással egyeztessenek.
            </p>
            <p>
              A Platformon megjelenő időjárási adatok tájékoztató jellegűek, és nem helyettesítik a hivatalos előrejelzést
              és a viharjelzést.
            </p>
          </Section>

          <Section title="7. Tiltott magatartások">
            <p>Tilos különösen:</p>
            <ul className="list-disc space-y-1 pl-6">
              <li>hamis személyazonossággal regisztrálni vagy más adatait jogosulatlanul használni,</li>
              <li>jogsértő, megtévesztő, sértő, zaklató, gyűlöletkeltő vagy obszcén tartalmat közzétenni,</li>
              <li>a Platformot reklámra, kéretlen üzenetek küldésére vagy a vitorlázáshoz nem kapcsolódó kereskedelmi célra használni,</li>
              <li>a Platform működését akadályozni, automatizált eszközzel adatokat gyűjteni vagy egyéb visszaélést elkövetni.</li>
            </ul>
          </Section>

          <Section title="8. Bejelentés és moderálás">
            <p>
              A szabálytalan hirdetést és a szabályszegő Felhasználót bármely Felhasználó bejelentheti a Platformon. A
              bejelentést a Szolgáltató bírálja el; a bejelentettet a bejelentő személyéről nem tájékoztatja. A Felhasználó
              más Felhasználót letilthat: ekkor egymás hirdetéseit nem látják, és egymás hirdetésére nem jelentkezhetnek. A
              letiltás bármikor feloldható, és arról a letiltott nem kap értesítést.
            </p>
            <p>
              A nyilvános szövegeket (hirdetés, hajó, esemény, profilnév) és a feltöltött képeket a Szolgáltató automatikusan,
              mesterséges intelligencia segítségével is ellenőrzi. A legdurvább kifejezéseket tartalmazó szöveg nem menthető;
              a gyanús hirdetést a Szolgáltató a döntéséig elrejti, a nyilvánvalóan szabálysértő (például meztelen vagy
              erőszakos) képet törli. A végső döntést ember hozza, és ha a Felhasználó tartalmát elrejti vagy törli, erről
              e-mailben értesíti.
            </p>
            <p>
              A Szolgáltató a szabályszegő tartalmat elrejtheti vagy törölheti, a szabályszegő fiókot korlátozhatja,
              letilthatja vagy törölheti. A döntés ellen a matrozkereso@gmail.com címen lehet kifogást tenni.
            </p>
          </Section>

          <Section title="9. Felhasználói tartalom">
            <p>
              A Felhasználó által feltöltött tartalom (szöveg, kép) az övé marad. A feltöltéssel hozzájárul ahhoz, hogy a
              Szolgáltató azt a Platform működéséhez szükséges mértékben megjelenítse.
            </p>
            <p>A Felhasználó csak olyan tartalmat tölthet fel, amelyhez joga van (például saját fényképet).</p>
            <p>
              A Szolgáltató a nyilvános hirdetéseket (a hirdetés címét, a hajó nevét és típusát, a verseny helyét és
              időpontját, valamint a hirdetés linkjét) a Matrózkereső saját közösségi oldalain, például a Facebook-oldalán is
              bemutathatja, a kapitány vagy más Felhasználó neve nélkül; a Felhasználó kérésére a posztot eltávolítja.
            </p>
          </Section>

          <Section title="10. Felelősségkorlátozás">
            <p>
              A Platform „adott állapotban” érhető el; a Szolgáltató nem garantálja a folyamatos és hibamentes működést.
            </p>
            <p>
              A Szolgáltató a jogszabályok által megengedett mértékben nem felel a Felhasználók által közzétett tartalmakért,
              a Felhasználók közötti megállapodásokért és vitákért, valamint az eseményeken bekövetkező károkért.
            </p>
          </Section>

          <Section title="11. Panaszkezelés és jogviták">
            <p>Panaszt a matrozkereso@gmail.com címen lehet tenni; arra 30 napon belül írásban válaszolunk.</p>
            <p>
              Fogyasztói jogvita esetén a Felhasználó a Budapesti Kereskedelmi és Iparkamara mellett működő Budapesti
              Békéltető Testülethez (bkik.hu) vagy a lakóhelye szerint illetékes békéltető testülethez, illetve bírósághoz
              fordulhat.
            </p>
            <p>Jelen ÁSZF-re a magyar jog irányadó.</p>
          </Section>

          <Section title="12. Adatkezelés">
            <p>
              A személyes adatok kezelését az{" "}
              <Link href="/adatkezelesi-tajekoztato" className="font-medium text-brand-ink underline underline-offset-4">
                Adatkezelési Tájékoztató
              </Link>{" "}
              írja le.
            </p>
          </Section>

          <Section title="13. Az ÁSZF módosítása">
            <p>
              A Szolgáltató jogosult az ÁSZF-et módosítani. A lényeges változásokról a hatálybalépés előtt legalább 15 nappal
              értesíti a Felhasználókat a Platformon vagy e-mailben. Aki a módosítást nem fogadja el, a fiókját törölheti.
            </p>
          </Section>
        </article>
      </main>
      <SiteFooter />
    </div>
  )
}
