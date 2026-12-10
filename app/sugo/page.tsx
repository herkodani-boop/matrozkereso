import type { ReactNode } from "react"
import Link from "next/link"
import { SiteFooter } from "@/components/site-footer"

export const metadata = {
  title: "Súgó | Matrózkereső",
  description: "Segítség a Matrózkereső használatához: csapat és események szervezése, meghívás, jelentkezés szabad helyre, levelek.",
}

const link = "font-semibold text-brand-ink underline underline-offset-4"

type Question = { question: string; answer: ReactNode }

const START = [
  {
    title: "Kapitány vagyok",
    steps: [
      "Regisztrálj, és vedd fel a hajódat.",
      "A Hajóm oldalon a Meghívás gombnál másold ki a linket, és küldd el a csapatodnak.",
      "Vedd fel a következő eseményt. A csapat levélben értesül róla, te pedig látod, ki jön.",
      "Ha hiányzik valaki, adj fel hirdetést.",
    ],
  },
  {
    title: "Csapattag vagy matróz vagyok",
    steps: [
      "Ha a kapitányod küldött linket, nyisd meg, és nyomd meg a Csatlakozom gombot.",
      "Ha még nincs csapatod, nézz körül a Szabad helyek között, és jelentkezz.",
      "Töltsd ki a profilodat, hogy a kapitány tudja, kit visz.",
      "Az eseményekre a levélből vagy a Csapataim oldalon válaszolhatsz.",
    ],
  },
]

const GROUPS: { id: string; title: string; questions: Question[] }[] = [
  {
    id: "csapat",
    title: "Csapat és meghívás",
    questions: [
      {
        question: "Hogyan hívom meg az egész csapatomat?",
        answer: "A Hajóm oldal Csapat fülén nyomd meg a Meghívás gombot. Ott egy linket találsz: másold be a csapat WhatsApp- vagy Messenger-csoportjába. Aki megnyitja, kérheti a felvételét, te pedig a Csapat fülön egyenként vagy egyszerre jóváhagyod. A link 30 napig él, és bármikor kikapcsolhatod.",
      },
      {
        question: "E-mailben is meghívhatok valakit?",
        answer: "Igen, ugyanott, a Meghívás ablak alján. Egyszerre több címet is beírhatsz, vesszővel vagy új sorban. A meghívó 7 napig érvényes, és újraküldheted. Akit e-mailben hívsz meg, azt már nem kell külön jóváhagynod.",
      },
      {
        question: "Mit látnak egymásról a csapattagok?",
        answer: "A nevet, a profilképet, a posztot, a telefonszámot és az e-mail-címet, valamint azt, ki megy az eseményekre. A csapaton kívül ezt senki nem látja.",
      },
      {
        question: "Hogyan lépek ki egy csapatból?",
        answer: "A Csapataim oldalon a tagok listája alatt. A közelgő eseményekre adott válaszaid törlődnek, és a kapitány értesítést kap.",
      },
      {
        question: "Több csapatnak is a tagja lehetek?",
        answer: "Igen. A Csapataim oldalon egy közös naptárban látod mindet, és jelezzük, ha két csapatodnak ugyanarra a napra van eseménye.",
      },
    ],
  },
  {
    id: "esemenyek",
    title: "Események",
    questions: [
      {
        question: "Hogyan veszek fel eseményt?",
        answer: "A Hajóm oldal Események fülén az Új esemény gombbal. Versenyt a szövetségi versenynaptárból is választhatsz, ekkor az adatok maguktól kitöltődnek. A találkozó időpontja nem kötelező, később is megadhatod.",
      },
      {
        question: "Honnan tudja meg a csapat, ha változik valami?",
        answer: "Az új, módosult és lemondott események az esti összefoglaló levélben és a csengőben is megjelennek. Ha az esemény 3 napon belül van, a csapat azonnal levelet kap.",
      },
      {
        question: "Hogyan jelzem, hogy megyek-e?",
        answer: "A levél Megyek vagy Nem megyek gombjával, belépés nélkül, vagy a Csapataim oldalon. A válaszodat bármikor módosíthatod. Ha lemondod, amire már igent mondtál, a kapitány levelet is kap róla. A levél gombjai csak neked szólnak, ezért ne küldd tovább a levelet.",
      },
      {
        question: "Kapitányként honnan tudom meg, ha valaki mégsem jön?",
        answer: "Ha valaki lemond egy eseményt, amire már igent mondott, levelet kapsz: 3 napon belüli eseménynél azonnal, a többit az esti összefoglalóban. Akkor is írunk, ha a lemondása után mégis jön. Hogy éppen ki jön, azt a Hajóm oldal Események fülén látod.",
      },
      {
        question: "Hogyan írok egyszerre mindenkinek, aki jön?",
        answer: "Kapitányként a kezdőlapodon, a következő eseménynél az Üzenet a résztvevőknek gombbal. Kiválaszthatod, kinek menjen: aki jön, aki még nem válaszolt, vagy a többieknek is.",
      },
    ],
  },
  {
    id: "szabad-helyek",
    title: "Hirdetés és jelentkezés",
    questions: [
      {
        question: "Hogyan jelentkezem egy hajóra?",
        answer: <>A <Link href="/bongeszes" className={link}>Szabad helyek</Link> oldalon nyiss meg egy hirdetést, nyomd meg a Jelentkezem gombot, és írj pár szót magadról. Ha még nincs fiókod, közben létrehozod: amit beírtál, megőrizzük, és az e-mail-címed megerősítése után magától elmegy. Ha a kapitány dönt, levelet kapsz.</>,
      },
      {
        question: "Kezdőként is jelentkezhetek?",
        answer: "Igen. A „Kezdőbarát” címkéjű hirdetéseknél a kapitány kifejezetten kezdőt is szívesen visz, és a fedélzeten megmutatják a teendőket.",
      },
      {
        question: "Vissza tudom vonni a jelentkezésemet?",
        answer: "Igen, a hirdetésnél vagy a kezdőlapodon a jelentkezéseidnél. Ha már elfogadtak, akkor is lemondhatod: a kapitány levelet kap róla, hogy időben kereshessen mást.",
      },
      {
        question: "Mi történik, ha változik, amire jelentkeztem?",
        answer: "Ha más lesz a nap vagy a helyszín, vagy elmarad az esemény, levelet kapsz. Ha így nem jó, a levélből egy gombbal vissza is léphetsz.",
      },
      {
        question: "Hogyan adok fel hirdetést?",
        answer: "A Hajóm oldalon a Hirdetés feladása gombbal, vagy közvetlenül egy eseményből. Megadhatod, hány embert keresel, és milyen posztokra. A jelentkezőket a Hirdetések fülön fogadod el vagy utasítod el.",
      },
      {
        question: "Hogyan osztom meg a hirdetésemet?",
        answer: "A Hajóm oldal Hirdetések fülén nyisd meg a hirdetést, és nyomd meg a Megosztás gombot. A linket kiteheted egy vitorlás csoportba, vagy elküldheted valakinek. Belépés nélkül is megnyílik, és a nevedből csak a keresztneved látszik rajta.",
      },
      {
        question: "Módosíthatom a feladott hirdetést?",
        answer: "Igen, ugyanott a Szerkesztés gombbal. Ha a hirdetés egy eseményhez tartozik, a nevét, a napját és a helyszínét az eseménynél tudod átírni, és a hirdetés követi. Ha az eseményt törlöd, a hirdetése lezárul, és a jelentkezők levelet kapnak.",
      },
      {
        question: "Mi a különbség az elfogadás és a csapattagság között?",
        answer: "Az elfogadás egy alkalomra szól. Csapattag akkor lesz valaki, ha meghívod a csapatodba, és elfogadja: onnantól minden eseményt lát.",
      },
      {
        question: "Miért nem látszik a hirdetésem?",
        answer: "A lezárt és a lejárt hirdetés nem jelenik meg a Szabad helyek között. Egy eseményre szóló hirdetés az esemény napján, a szezonra szóló a végdátumán jár le.",
      },
    ],
  },
  {
    id: "fiok",
    title: "Levelek és fiók",
    questions: [
      {
        question: "Milyen leveleket kapok, és hogyan kapcsolom ki?",
        answer: <>A csapataidról naponta legfeljebb egy összefoglalót küldünk, csak ha van újdonság, és külön levelet a 3 napon belüli változásokról. Kapitányként a lemondások is ezekben jönnek. Mindkettőt kikapcsolhatod a <Link href="/profil#levelek" className={link}>Profilom oldalon</Link> vagy a levelek alján.</>,
      },
      {
        question: "Nem érkezett meg a levél. Mit tegyek?",
        answer: "Nézd meg a levélszemét és a Promóciók mappát is. A megerősítő levelet a bejelentkezésnél újra kérheted. Ha így sem jön meg, írj nekünk.",
      },
      {
        question: "Kitehetem a telefonom kezdőképernyőjére?",
        answer: "Igen, és utána úgy nyílik meg, mint egy alkalmazás. iPhone-on a Safari Megosztás gombjával, majd a Főképernyőhöz adás ponttal. Androidon a Chrome menüjében (a három pont) az Alkalmazás telepítése vagy a Hozzáadás a kezdőképernyőhöz ponttal. iPhone-on az első megnyitáskor még egyszer be kell jelentkezned.",
      },
      {
        question: "Elfelejtettem a jelszavamat.",
        answer: "A bejelentkezésnél válaszd az Elfelejtettem a jelszavam lehetőséget, és kövesd a levélben kapott linket.",
      },
      {
        question: "Hogyan törlöm a fiókomat?",
        answer: <>A <Link href="/profil" className={link}>Profilom oldal</Link> alján. A törlés végleges: a profilod, a hajód, az eseményeid és a jelentkezéseid is törlődnek.</>,
      },
    ],
  },
]

export default function SugoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-secondary/60">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Súgó</h1>
          <p className="mt-1 text-muted-foreground">Hogyan kezdj hozzá, és mit merre találsz.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {START.map((card) => (
            <section key={card.title} aria-label={card.title} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-lg font-bold">{card.title}</h2>
              <ol className="mt-3 flex flex-col gap-3">
                {card.steps.map((step, index) => (
                  <li key={step} className="flex gap-3 text-[15px] leading-relaxed">
                    <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-ink">{index + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>

        {GROUPS.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-cim`} className="scroll-mt-20">
            <h2 id={`${group.id}-cim`} className="text-xl font-bold tracking-tight">{group.title}</h2>
            <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-card">
              {group.questions.map((item) => (
                <details key={item.question} className="group border-b border-border/70 last:border-b-0">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 font-semibold outline-none transition-colors hover:bg-secondary/60 focus-visible:bg-secondary [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <span aria-hidden="true" className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-prose px-5 pb-4 text-[15px] leading-relaxed text-foreground/85">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <section aria-labelledby="sugo-kapcsolat" className="rounded-2xl bg-brand-soft px-5 py-4 text-brand-ink">
          <h2 id="sugo-kapcsolat" className="font-semibold">Nem találtad meg a választ?</h2>
          <p className="mt-1 text-[15px]">
            Írj nekünk: <a href="mailto:matrozkereso@gmail.com" className="font-semibold underline underline-offset-4">matrozkereso@gmail.com</a>
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
