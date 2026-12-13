// Az első szűrő a nyilvános szövegekre (hirdetés, hajó, esemény, profilnév): a legdurvább szavakat mentéskor megállítja.
// Szándékosan rövid, hogy ne akassza meg a jóhiszemű szöveget (például a „faszerkezet” vagy a „szárazföld” átmegy). A
// finomabb eseteket (sértegetés, csalás, reklám) utólag Claude nézi meg (lib/moderation.ts).

// Pontos szóalakok (ékezet nélkül, kisbetűvel).
const EXACT = new Set([
  "fasz", "faszom", "faszomat", "faszt", "faszok", "faszfej", "faszfejek", "faszkalap", "faszsag", "faszsagot", "faszszopo",
  "pina", "pinat", "pinaja", "pinad", "pinak",
  "bassza", "basszam", "basszad", "basszak", "basszatok",
  "kocsog", "kocsogok", "lotyo", "lotyok", "seggfej", "seggfejek", "cigo", "cigok",
  "nigger", "niggers", "nigga", "niggas", "fag", "fags", "faggot", "faggots", "retard", "retards", "asshole", "assholes", "shit", "shits", "shitty", "bullshit",
])
// Szókezdetek, ahol ártatlan szó nem valószínű.
const PREFIXES = [/^kurv/, /^geci/, /^buzi/, /^picsa/, /^csicsk/, /^ribanc/, /^fuck/, /^cunt/, /^bitch/, /^whore/, /^slut/]
// A „basz” csak az eredeti alakban számít: a „basszus” betűismétlés nélkül „baszus” lenne. Utána nem jöhet k („baszk”).
const ORIGINAL_ONLY = [/^(ki|el|meg|le|fel|be|szet|ossze)?basz(?!k)/]
const CONTAINS = [/fuck/, /motherf/]

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" }

function normalize(text: string) {
  return text
    .toLocaleLowerCase("hu")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[013457@$]/g, (character) => LEET[character] ?? character)
}

// Szavak, és a betűnként elválasztott alakok („k u r v a”, „k.u.r.v.a”) összevonva.
function tokens(text: string) {
  const parts = normalize(text).split(/[^a-z]+/).filter(Boolean)
  const merged: string[] = []
  let run = ""
  for (const part of parts) {
    if (part.length === 1) {
      run += part
      continue
    }
    if (run.length > 1) merged.push(run)
    run = ""
    merged.push(part)
  }
  if (run.length > 1) merged.push(run)
  return merged
}

const collapseRepeats = (word: string) => word.replace(/(.)\1+/g, "$1")

function isProfane(word: string) {
  if (ORIGINAL_ONLY.some((pattern) => pattern.test(word))) return true
  return [word, collapseRepeats(word)].some(
    (form) => EXACT.has(form) || PREFIXES.some((pattern) => pattern.test(form)) || CONTAINS.some((pattern) => pattern.test(form)),
  )
}

export function findProfanity(...texts: (string | null | undefined)[]) {
  for (const text of texts) {
    if (!text) continue
    const hit = tokens(text).find(isProfane)
    if (hit) return hit
  }
  return null
}

export const PROFANITY_ERROR = "Ebben a szövegben nem megengedett szó van. Kérlek, fogalmazd át."
