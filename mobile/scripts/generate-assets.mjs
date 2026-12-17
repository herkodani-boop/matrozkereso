// Az alkalmazás ikonjai és nyitóképe a logóból (public/matrozkereso-logo-csomag/matrozkereso-ikon.svg rajzolata).
// Futtatás a mobile mappából: node scripts/generate-assets.mjs (a sharp a webes projekt csomagjai közül jön).
// A logó cseréjekor újra kell futtatni, és új bolti változatot kell kiadni.
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const NAVY = "#0E3F57"

// A jel rajzolata az ikon SVG-jéből; a befoglaló doboza (a körrel és a nyél végével) x, y: 79–394.
const MARK = `<defs><clipPath id="i"><circle cx="210" cy="210" r="109"/></clipPath></defs>
<line x1="298" y1="298" x2="378" y2="378" stroke="#E8833A" stroke-width="32" stroke-linecap="round"/>
<circle cx="210" cy="210" r="109" fill="${NAVY}"/><path clip-path="url(#i)" d="M80 292 q 22 -10 44 0 t 44 0 t 44 0 t 44 0 t 44 0 t 44 0 V340 H80 Z" fill="#3E8FA8"/>
<polygon points="216,126 216,264 282,264" fill="#FFFFFF"/>
<polygon points="204,146 204,264 150,264" fill="#E8833A"/>
<path d="M146 272 H290 L272 292 H164 Z" fill="#FFFFFF"/>
<circle cx="210" cy="210" r="120" fill="none" stroke="#FFFFFF" stroke-width="22"/>`
const MARK_CENTER = 236.5
const MARK_SIZE = 315

// size: a kép oldala képpontban; fraction: a jel szélessége a kép arányában; shape: háttér (none, square, rounded, circle).
function svg(size, fraction, shape) {
  const scale = (size * fraction) / MARK_SIZE
  const background =
    shape === "square" ? `<rect width="${size}" height="${size}" fill="${NAVY}"/>`
    : shape === "rounded" ? `<rect width="${size}" height="${size}" rx="${size * 0.22}" fill="${NAVY}"/>`
    : shape === "circle" ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${NAVY}"/>`
    : ""
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${background}` +
      `<g transform="translate(${size / 2} ${size / 2}) scale(${scale}) translate(${-MARK_CENTER} ${-MARK_CENTER})">${MARK}</g></svg>`,
  )
}

async function png(file, size, fraction, shape, { flatten = false } = {}) {
  const path = join(root, file)
  mkdirSync(dirname(path), { recursive: true })
  let image = sharp(svg(size, fraction, shape), { density: 72 * Math.max(1, size / 512) }).resize(size, size)
  // Az App Store ikonja nem lehet átlátszó.
  if (flatten) image = image.flatten({ background: NAVY })
  writeFileSync(path, await image.png({ compressionLevel: 9 }).toBuffer())
}

const res = "android/app/src/main/res"
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }

for (const [name, factor] of Object.entries(densities)) {
  // Régi (Android 8 előtti) indítók: lekerekített és kerek ikon, 48 dp.
  await png(`${res}/mipmap-${name}/ic_launcher.png`, 48 * factor, 0.62, "rounded")
  await png(`${res}/mipmap-${name}/ic_launcher_round.png`, 48 * factor, 0.62, "circle")
  // Adaptív ikon előtere, 108 dp; a telefon a középső 66 dp-s kört biztosan mutatja, ezért a jel 52%.
  await png(`${res}/mipmap-${name}/ic_launcher_foreground.png`, 108 * factor, 0.52, "none")
  // Nyitókép-ikon (Android 12+): 240 dp, a középső 160 dp-s körben látszik.
  await png(`${res}/drawable-${name}/splash_icon.png`, 240 * factor, 0.5, "none")
}

writeFileSync(
  join(root, `${res}/values/ic_launcher_background.xml`),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${NAVY}</color>\n</resources>\n`,
)

// iPhone: egyetlen 1024-es ikon (a rendszer kerekíti), és a nyitókép.
const ios = "ios/App/App/Assets.xcassets"
await png(`${ios}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 0.62, "square", { flatten: true })
for (const file of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
  await png(`${ios}/Splash.imageset/${file}`, 2732, 0.16, "square", { flatten: true })
}

console.log("Kész: Android- és iOS-ikonok, nyitókép.")
