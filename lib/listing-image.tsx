import { ImageResponse } from "next/og"
import sharp from "sharp"
import { capitalizeFirst } from "@/lib/event-format"
import { crewWanted, formatListingDays } from "@/lib/listing"
import type { PublicListing } from "@/lib/listing-data"

// A megosztott hirdetés képe: a hajó fotója, rajta, hogy hány embert keresnek, hova és mikor. A szöveget a next/og
// rajzolja, a fotóval a sharp teszi össze. JPEG lesz belőle, mert a WhatsApp a nagy PNG képet nem mutatja meg.

const WIDTH = 1200
const HEIGHT = 630
const PHOTO_TIMEOUT_MS = 6000

// A beépített betűnek csak normál vastagsága van; a félkövért vékony körvonal adja.
const bold = (width: number) => ({ WebkitTextStrokeWidth: `${width}px`, WebkitTextStrokeColor: "#ffffff" })

const shorten = (text: string, length: number) => (text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text)

function Overlay({ listing, withPhoto }: { listing: PublicListing; withPhoto: boolean }) {
  const heading = crewWanted(listing.crewNeeded, "captain")
  const facts = [capitalizeFirst(formatListingDays(listing)), listing.location].filter(Boolean).join(" · ")
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "54px 60px",
        color: "#ffffff",
        backgroundImage: withPhoto
          ? "linear-gradient(90deg, rgba(8, 34, 48, 0.92) 0%, rgba(8, 34, 48, 0.76) 50%, rgba(8, 34, 48, 0.05) 100%)"
          : "linear-gradient(135deg, #0e3f57 0%, #1d5f7e 100%)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 780 }}>
        <div style={{ fontSize: heading.length > 16 ? 72 : 84, lineHeight: 1.1, letterSpacing: "-0.02em", ...bold(3) }}>{heading}</div>
        <div style={{ fontSize: 50, lineHeight: 1.25, marginTop: 18, ...bold(1.3) }}>{shorten(listing.title, 56)}</div>
        <div style={{ fontSize: 40, lineHeight: 1.35, marginTop: 14 }}>{shorten(facts, 68)}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 40, ...bold(1.2) }}>
        <svg width="72" height="72" viewBox="76 76 322 322">
          <line x1="298" y1="298" x2="378" y2="378" stroke="#E8833A" strokeWidth="32" strokeLinecap="round" />
          <circle cx="210" cy="210" r="109" fill="#FFFFFF" />
          <path d="M104 290 q 11 -5 22 -2 t 44 0 t 44 0 t 44 0 t 44 0 a 109 109 0 0 1 -198 0 Z" fill="#3E8FA8" />
          <polygon points="216,126 216,264 282,264" fill="#0E3F57" />
          <polygon points="204,146 204,264 150,264" fill="#E8833A" />
          <path d="M146 272 H290 L272 292 H164 Z" fill="#0E3F57" />
          <circle cx="210" cy="210" r="120" fill="none" stroke="#0E3F57" strokeWidth="22" />
        </svg>
        <div style={{ marginLeft: 20 }}>Matrózkereső</div>
      </div>
    </div>
  )
}

// A hajó képének címét a kapitány adja meg, ezért a szerver csak a saját tárolónkból tölt le képet.
export function isOwnBoatPhoto(url: string | null): url is string {
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "")
  if (!url || !storage || !URL.canParse(url)) return false
  return new URL(url).href.startsWith(`${storage}/storage/v1/object/public/boats/`)
}

// A fotó a kártyákkal azonos kivágással: a kapitány által kijelölt pont maradjon a képben.
async function loadPhoto({ imageUrl, focusX, focusY }: PublicListing["boat"]) {
  if (!isOwnBoatPhoto(imageUrl)) return null
  try {
    const response = await fetch(imageUrl, { signal: AbortSignal.timeout(PHOTO_TIMEOUT_MS) })
    if (!response.ok) throw new Error(`A kép nem tölthető le (${response.status}).`)
    const { data, info } = await sharp(Buffer.from(await response.arrayBuffer()))
      .autoOrient()
      .resize({ width: WIDTH, height: HEIGHT, fit: "outside" })
      .flatten({ background: "#0e3f57" })
      .toBuffer({ resolveWithObject: true })
    return sharp(data).extract({
      left: Math.round(((info.width - WIDTH) * focusX) / 100),
      top: Math.round(((info.height - HEIGHT) * focusY) / 100),
      width: WIDTH,
      height: HEIGHT,
    })
  } catch (error) {
    console.error("A megosztási kép fotójának hibája:", error)
    return null
  }
}

export async function renderShareImage(listing: PublicListing): Promise<Buffer> {
  const photo = await loadPhoto(listing.boat)
  const overlay = Buffer.from(await new ImageResponse(<Overlay listing={listing} withPhoto={photo !== null} />, { width: WIDTH, height: HEIGHT }).arrayBuffer())
  const base = photo ?? sharp({ create: { width: WIDTH, height: HEIGHT, channels: 3, background: "#0e3f57" } })
  return base.composite([{ input: overlay }]).jpeg({ quality: 82, mozjpeg: true }).toBuffer()
}
