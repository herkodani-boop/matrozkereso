// Hajókép nélkül: semleges helykitöltő, ami kitölti a képnek szánt, `relative` dobozt.
// Nagy dobozban a logó hajója a vízen. A doboz aránya 1:1 és 4:1 között bármi lehet:
// a kép `slice` módban vágódik, ezért a hajó a közepén van.
// Bélyegképnél (10rem alatt) a jelenet olvashatatlanul apró lenne: ott csak a hajó látszik, hullámok nélkül.
const WAVE = "q 20 -7 40 0 t 40 0 ".repeat(6)

function LogoBoat() {
  return (
    <>
      <polygon points="216,126 216,264 282,264" />
      <polygon points="204,146 204,264 150,264" />
      <path d="M146 272 H290 L272 292 H164 Z" />
    </>
  )
}

export function BoatPlaceholder() {
  return (
    <span className="@container absolute inset-0 bg-brand-soft" aria-hidden="true">
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="hidden h-full w-full fill-brand-ink @[10rem]:block">
        <path d={`M-40 172 ${WAVE}V320 H-40 Z`} fillOpacity={0.08} />
        <g transform="translate(108.4 57.4) scale(.42)" fillOpacity={0.5}>
          <LogoBoat />
        </g>
        <path d={`M-40 188 ${WAVE}V320 H-40 Z`} fillOpacity={0.1} />
      </svg>
      <span className="flex h-full w-full items-center justify-center @[10rem]:hidden">
        <svg viewBox="146 126 144 166" className="h-1/2 max-h-10 fill-brand-ink" fillOpacity={0.4}>
          <LogoBoat />
        </svg>
      </span>
    </span>
  )
}
