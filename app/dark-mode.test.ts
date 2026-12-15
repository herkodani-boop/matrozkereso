import fs from "node:fs"
import path from "node:path"
import { expect, it } from "vitest"

// A felületet többnyire világos módban nézzük, ott a sötét mód hibái nem látszanak. Ez a próba azokat a fix
// világos színeket keresi, amelyek sötétben olvashatatlanok. Helyettük text-brand-ink, bg-brand-soft, bg-card
// vagy dark: pár kell.
const ALLOWED = [
  "rounded-full bg-white", // a kapcsoló gombja a színes sávon
  "bg-amber-100 px-4 py-3 text-sm leading-relaxed text-amber-950", // üzenet a nyitó fényképen
]
const BRAND_TEXT = /(?<![\w:-])text-brand(?![\w-])/
const WHITE_SURFACE = /(?<![\w:-])bg-white(?![\w/])/
const LIGHT_SURFACE = /(?<![\w:-])bg-(?:slate|red|orange|amber|yellow|green|emerald|teal|sky|blue|rose)-(?:50|100|200)(?![\w/])/
const DARK_TEXT = /(?<![\w:-])text-(?:slate|red|orange|amber|yellow|green|emerald|teal|sky|blue|rose)-(?:700|800|900|950)(?![\w/])/

function problemIn(classes: string) {
  if (ALLOWED.some((allowed) => classes.includes(allowed))) return null
  // Fehér gombon vagy címkén (bg-white, bg-white/90) a kék szöveg sötétben is jó.
  if (BRAND_TEXT.test(classes) && !classes.includes("bg-white")) return "text-brand sötét alapon"
  // Fehér felület csak saját sötét párral maradhat (például a Google-gomb, amelynek színét a Google írja elő).
  if (WHITE_SURFACE.test(classes) && !BRAND_TEXT.test(classes) && !/(?<![\w-])dark:bg-/.test(classes)) return "fehér felület"
  if ((LIGHT_SURFACE.test(classes) || DARK_TEXT.test(classes)) && !classes.includes("dark:")) return "világos szín dark: pár nélkül"
  return null
}

it("uses colors that stay readable in dark mode", () => {
  const files = ["app", "components"]
    .flatMap((folder) => fs.readdirSync(folder, { recursive: true, encoding: "utf8" }).map((file) => path.join(folder, file)))
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
  const problems = files.flatMap((file) =>
    fs.readFileSync(file, "utf8").split(/["'`]/).flatMap((classes) => {
      const problem = problemIn(classes)
      return problem ? [`${file}: ${problem}: ${classes.trim().slice(0, 120)}`] : []
    }),
  )
  expect(files.length).toBeGreaterThan(50)
  expect(problems).toEqual([])
})

// A Tailwind alapból a szövegszín felével írja a helykitöltőt, ez fehéren csak kb. 3,4:1. A közös Input
// komponens text-muted-foreground-ot ad neki; a saját <input> és <textarea> mezőknek is ez kell.
it("gives every raw input and textarea with a placeholder a readable placeholder color", () => {
  const files = ["app", "components"]
    .flatMap((folder) => fs.readdirSync(folder, { recursive: true, encoding: "utf8" }).map((file) => path.join(folder, file)))
    .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
  let fields = 0
  const problems = files.flatMap((file) => {
    const source = fs.readFileSync(file, "utf8")
    // A JSX-ben a mező a />-ig tart; a => a nyílfüggvényekben nem zárja le.
    return [...source.matchAll(/<(?:input|textarea)\b[\s\S]*?(?:\/>|<\/textarea>)/g)].flatMap((match) => {
      fields++
      const tag = match[0]
      if (!/\splaceholder=/.test(tag) || /placeholder:text-/.test(tag)) return []
      return [`${file}:${source.slice(0, match.index).split("\n").length}`]
    })
  })
  expect(fields).toBeGreaterThan(20)
  expect(problems).toEqual([])
})

it("switches the dark colors and the dark: classes together, by the device setting", () => {
  const css = fs.readFileSync("app/globals.css", "utf8")
  expect(css).toContain("@media (prefers-color-scheme: dark)")
  expect(css).not.toContain("@custom-variant dark")
})

// A Szabad helyek sora csak a márka tokenjeit használja; a nyers színes felületnek (borostyán, piros, smaragd) mindig
// van sötét párja, a márkaszínek pedig tokenből jönnek, így sötétben is olvashatók.
it("keeps the Szabad helyek row readable in dark mode", () => {
  const source = fs.readFileSync("components/browse/listing-row.tsx", "utf8")
  const classes = source.split(/["'`]/)
  for (const token of ["bg-success-soft", "text-success-ink", "bg-brand-soft", "text-brand-ink", "bg-card"]) expect(source).toContain(token)
  const raw = classes.filter((chunk) => /(?<![\w:-])bg-(?:amber|red|emerald)-\d+/.test(chunk))
  expect(raw.length).toBeGreaterThan(0)
  for (const chunk of raw) expect(chunk, chunk).toMatch(/dark:/)
  expect(classes.some((chunk) => /(?<![\w:-])bg-white(?![\w/])/.test(chunk))).toBe(false)
})
