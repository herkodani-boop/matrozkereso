// A hajó bázis kikötője, az esemény és a hirdetés helyszíne szabad szöveg marad, de mellé egy stabil települést is
// mentünk (place_key). Ez a lista a települések és a gyakori kikötők forrása. Az adatbázis ugyanezeket az
// alakokat használja a place_key kiszámításához (supabase/migrations/place-keys-migration.sql); a lib/places.test.ts
// ellenőrzi, hogy a migráció listája egyezik ezzel, ezért a lista módosítása után a migrációt is újra kell generálni:
//   node scripts/generate-place-sql.mjs

export type PlacePart = "északi" | "déli" | "egyéb"

export type Place = {
  // Stabil kulcs: a név ékezet nélkül, kisbetűvel, kötőjellel. Mentés után nem változtatjuk.
  key: string
  name: string
  part: PlacePart
  latitude: number
  longitude: number
  // A település gyakori alakjai (rövidítés, kerület, elírás). Az ékezet nélküli változat nem kell, a keresés eltünteti.
  aliases?: string[]
  // Kikötők, egyesületek: ha egy szövegben szerepelnek, a település hozzájuk tartozik. A javaslatlistában
  // „Település, kikötő” alakban jelennek meg.
  harbors?: string[]
}

type PlaceSeed = Omit<Place, "key"> & { key?: string }

const SEEDS: PlaceSeed[] = [
  // Északi part, keletről nyugatra
  { name: "Balatonakarattya", part: "északi", latitude: 47.019, longitude: 18.156, aliases: ["Akarattya"] },
  { name: "Balatonkenese", part: "északi", latitude: 47.04, longitude: 18.107, aliases: ["Kenese"] },
  { name: "Balatonfűzfő", part: "északi", latitude: 47.067, longitude: 18.05, aliases: ["Fűzfő"] },
  { name: "Balatonalmádi", part: "északi", latitude: 47.035, longitude: 18.021, aliases: ["Almádi"] },
  { name: "Alsóörs", part: "északi", latitude: 46.991, longitude: 17.976 },
  { name: "Lovas", part: "északi", latitude: 46.994, longitude: 17.957 },
  { name: "Paloznak", part: "északi", latitude: 46.984, longitude: 17.94 },
  { name: "Csopak", part: "északi", latitude: 46.977, longitude: 17.918 },
  {
    name: "Balatonfüred",
    part: "északi",
    latitude: 46.962,
    longitude: 17.872,
    aliases: ["Füred", "Balatonfüredi"],
    harbors: ["BYC", "Füredi Yacht Club", "Déli kikötő"],
  },
  { name: "Aszófő", part: "északi", latitude: 46.913, longitude: 17.846 },
  { name: "Tihany", part: "északi", latitude: 46.914, longitude: 17.889, aliases: ["Tihanyi", "Tihanyrév"] },
  { name: "Örvényes", part: "északi", latitude: 46.915, longitude: 17.816 },
  { name: "Balatonudvari", part: "északi", latitude: 46.904, longitude: 17.803 },
  { name: "Balatonakali", part: "északi", latitude: 46.882, longitude: 17.753 },
  { name: "Zánka", part: "északi", latitude: 46.871, longitude: 17.685 },
  { name: "Balatonszepezd", part: "északi", latitude: 46.856, longitude: 17.667, aliases: ["Szepezd"] },
  { name: "Révfülöp", part: "északi", latitude: 46.826, longitude: 17.62 },
  { name: "Ábrahámhegy", part: "északi", latitude: 46.81, longitude: 17.556 },
  { name: "Badacsony", part: "északi", latitude: 46.803, longitude: 17.496, aliases: ["Badacsonytomaj", "Badacsonytördemic", "Bdacsony"] },
  { name: "Szigliget", part: "északi", latitude: 46.801, longitude: 17.435 },
  { name: "Balatonederics", part: "északi", latitude: 46.809, longitude: 17.381 },
  { name: "Balatongyörök", part: "északi", latitude: 46.758, longitude: 17.355 },
  { name: "Vonyarcvashegy", part: "északi", latitude: 46.757, longitude: 17.312 },
  { name: "Gyenesdiás", part: "északi", latitude: 46.771, longitude: 17.287 },
  // Keszthely a tó nyugati vége; a partszerinti szűrőben az északi part végeként szerepel.
  { name: "Keszthely", part: "északi", latitude: 46.768, longitude: 17.243, aliases: ["Fenékpuszta"] },

  // Déli part, keletről nyugatra
  { name: "Balatonvilágos", part: "déli", latitude: 46.963, longitude: 18.16 },
  { name: "Siófok", part: "déli", latitude: 46.904, longitude: 18.058, aliases: ["Siófoki", "Szabadifürdő"] },
  { name: "Zamárdi", part: "déli", latitude: 46.885, longitude: 17.954 },
  { name: "Szántód", part: "déli", latitude: 46.865, longitude: 17.901, aliases: ["Szántódrév"] },
  { name: "Balatonföldvár", part: "déli", latitude: 46.853, longitude: 17.881, aliases: ["Földvár", "Balatonföldvári"], harbors: ["Spartacus"] },
  { name: "Balatonszárszó", part: "déli", latitude: 46.829, longitude: 17.824, aliases: ["Szárszó"] },
  { name: "Balatonőszöd", part: "déli", latitude: 46.806, longitude: 17.8, aliases: ["Őszöd"] },
  { name: "Balatonszemes", part: "déli", latitude: 46.81, longitude: 17.78, aliases: ["Szemes"] },
  { name: "Balatonlelle", part: "déli", latitude: 46.783, longitude: 17.695, aliases: ["Lelle"] },
  { name: "Balatonboglár", part: "déli", latitude: 46.775, longitude: 17.644, aliases: ["Boglár"] },
  { name: "Fonyód", part: "déli", latitude: 46.743, longitude: 17.558 },
  { name: "Balatonfenyves", part: "déli", latitude: 46.715, longitude: 17.492 },
  { name: "Balatonmáriafürdő", part: "déli", latitude: 46.706, longitude: 17.371, aliases: ["Máriafürdő"] },
  { name: "Balatonberény", part: "déli", latitude: 46.707, longitude: 17.32 },

  // Más vizek: a versenynaptárban és az időjárás mérőhelyei között szerepelnek
  { name: "Agárd", part: "egyéb", latitude: 47.191, longitude: 18.594 },
  { name: "Gárdony", part: "egyéb", latitude: 47.209, longitude: 18.636 },
  { name: "Velence", part: "egyéb", latitude: 47.239, longitude: 18.655 },
  { name: "Tiszafüred", part: "egyéb", latitude: 47.617, longitude: 20.767 },
  { name: "Poroszló", part: "egyéb", latitude: 47.65, longitude: 20.667 },
  { name: "Abádszalók", part: "egyéb", latitude: 47.467, longitude: 20.6 },
  { name: "Fertőrákos", part: "egyéb", latitude: 47.72, longitude: 16.65 },
  { name: "Budapest", part: "egyéb", latitude: 47.498, longitude: 19.04 },
]

const ACCENT_FROM = "áéíóöőúüűÁÉÍÓÖŐÚÜŰ"
const ACCENT_TO = "aeiooouuuaeiooouuu"

// Összehasonlítható alak: kisbetű, ékezet nélkül, minden más jel szóköz. Az adatbázis place_key_for függvénye
// ugyanezt csinálja (translate + lower + regexp_replace), a kettőnek egyeznie kell.
export function normalizePlaceText(value: string) {
  let result = ""
  for (const character of value) {
    const index = ACCENT_FROM.indexOf(character)
    result += index >= 0 ? ACCENT_TO[index] : character
  }
  return result.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
}

export const PLACES: readonly Place[] = SEEDS.map((seed) => ({ ...seed, key: seed.key ?? normalizePlaceText(seed.name).replace(/ /g, "-") }))

const PLACES_BY_KEY = new Map(PLACES.map((place) => [place.key, place]))

export function placeByKey(key: string | null | undefined) {
  return key ? PLACES_BY_KEY.get(key) ?? null : null
}

// Az összes keresési alak (normalizálva), a hosszabbtól a rövidebbig: a hosszabb egyezés erősebb, mint a rövidebb
// („Balatonfüred” a „Füred” előtt, a kikötő neve a rövid „Déli” előtt).
export const PLACE_ALIASES: readonly { alias: string; key: string }[] = (() => {
  const seen = new Map<string, string>()
  for (const place of PLACES) {
    // „BalatonBadacsony”, „Balatonzamárdi”: a parti településeket sokan Balaton- előtaggal írják egybe.
    const prefixed = place.part !== "egyéb" && !normalizePlaceText(place.name).startsWith("balaton") ? [`Balaton${place.name}`] : []
    for (const text of [place.name, ...(place.aliases ?? []), ...prefixed, ...(place.harbors ?? [])]) {
      const alias = normalizePlaceText(text)
      if (alias && !seen.has(alias)) seen.set(alias, place.key)
    }
  }
  return Array.from(seen, ([alias, key]) => ({ alias, key })).sort((a, b) => b.alias.length - a.alias.length || (a.alias < b.alias ? -1 : 1))
})()

// Szabad szövegből megkeresi a települést, részenként is: „BYC, Balatonfüred”, „Füredi Yacht Club”, „siofok kikötő”.
// Az alaknak egész szóként kell szerepelnie; több találatnál a leghosszabb nyer. Nincs egyezés: null.
export function findPlace(text: string | null | undefined): Place | null {
  const normalized = normalizePlaceText(text ?? "")
  if (!normalized) return null
  const padded = ` ${normalized} `
  const hit = PLACE_ALIASES.find(({ alias }) => padded.includes(` ${alias} `))
  return hit ? PLACES_BY_KEY.get(hit.key) ?? null : null
}

// Ha a szöveg önmagában egy település (vagy annak ismert alakja), a szabályos nevét adja; különben null.
// A versenynaptár helyneveinek javítására való („Siofok” → „Siófok”).
export function canonicalPlaceName(text: string) {
  const normalized = normalizePlaceText(text)
  if (!normalized) return null
  const hit = PLACE_ALIASES.find(({ alias }) => alias === normalized)
  const place = hit ? PLACES_BY_KEY.get(hit.key) : null
  if (!place) return null
  // Kikötő vagy egyesület neve önmagában nem a település: ott a szöveget nem írjuk át.
  const isSettlementForm = [place.name, ...(place.aliases ?? [])].some((form) => normalizePlaceText(form) === normalized)
  return isSettlementForm ? place.name : null
}



// Javaslatok gépeléshez: települések és „Település, kikötő” párok. A kereső minden beírt szóra egy szó elejét keresi
// a javaslatban vagy a település ismert alakjaiban („füre” → Balatonfüred, „byc” → Balatonfüred, BYC).
export function suggestPlaces(query: string, limit = 6): string[] {
  const words = normalizePlaceText(query).split(" ").filter(Boolean)
  if (words.length === 0) return []
  const scored: { label: string; score: number; order: number }[] = []
  let order = 0
  for (const place of PLACES) {
    const nameWords = normalizePlaceText(place.name).split(" ")
    const aliasWords = (place.aliases ?? []).flatMap((alias) => normalizePlaceText(alias).split(" "))
    const entries = [
      { label: place.name, extra: [] as string[] },
      ...(place.harbors ?? []).map((harbor) => ({ label: `${place.name}, ${harbor}`, extra: normalizePlaceText(harbor).split(" ") })),
    ]
    for (const entry of entries) {
      const candidateWords = [...nameWords, ...aliasWords, ...entry.extra]
      const matches = words.every((word) => candidateWords.some((candidate) => candidate.startsWith(word)))
      order++
      if (!matches) continue
      const starts = normalizePlaceText(entry.label).startsWith(words.join(" "))
      // A pontos kérdést (a beírt szöveg az egész javaslat) nem ajánljuk fel még egyszer.
      if (normalizePlaceText(entry.label) === words.join(" ")) continue
      scored.push({ label: entry.label, score: (starts ? 0 : 10) + (entry.extra.length ? 1 : 0), order })
    }
  }
  return scored.sort((a, b) => a.score - b.score || a.order - b.order).slice(0, limit).map((item) => item.label)
}

