import type { ReactNode } from "react"
import Link from "next/link"

// A Súgó tartalma (app/sugo/page.tsx). Az ügyfélszolgálati agent is ebből dolgozik (lib/help-text.ts), hogy ugyanazt
// mondja, mint az oldal.

const link = "font-semibold text-brand-ink underline underline-offset-4"

// hideInApp: a telefonos alkalmazásban nem látszik (ott nincs értelme, például a kezdőképernyőre tétel).
export type Question = { question: string; answer: ReactNode; hideInApp?: boolean }

export const START = [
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

export const GROUPS: { id: string; title: string; questions: Question[] }[] = [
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
        hideInApp: true,
        answer: "Igen, és utána úgy nyílik meg, mint egy alkalmazás. iPhone-on a Safari Megosztás gombjával, majd a Főképernyőhöz adás ponttal. Androidon a Chrome menüjében (a három pont) az Alkalmazás telepítése vagy a Hozzáadás a kezdőképernyőhöz ponttal. iPhone-on az első megnyitáskor még egyszer be kell jelentkezned.",
      },
      {
        question: "Elfelejtettem a jelszavamat.",
        answer: "A bejelentkezésnél válaszd az Elfelejtettem a jelszavam lehetőséget, és kövesd a levélben kapott linket.",
      },
      {
        question: "Hogyan módosítom az e-mail-címemet?",
        answer: <>A <Link href="/profil#email-cim" className={link}>Profilom oldalon</Link>. A mostani és az új címedre is küldünk egy levelet, és a cím akkor változik meg, ha mindkettőben a gombra kattintottál. Ha a régi címedet már nem éred el, írj nekünk.</>,
      },
      {
        question: "Hogyan törlöm a hajómat?",
        answer: "A Hajóm oldalon nyisd meg a hajó szerkesztését (ceruza ikon), és alul nyomd meg a Hajó törlése gombot. A fiókod megmarad, és utána új hajót is felvehetsz. A közelgő eseményeid elmaradnak, a hirdetéseid lezárulnak, erről a csapat és a jelentkezők értesítést kapnak. Ha véletlenül törölted, írj nekünk.",
      },
      {
        question: "Hogyan törlöm a fiókomat?",
        answer: <>A <Link href="/profil" className={link}>Profilom oldal</Link> alján. A törlés végleges: a profilod, a hajód, az eseményeid és a jelentkezéseid is törlődnek.</>,
      },
    ],
  },
]
