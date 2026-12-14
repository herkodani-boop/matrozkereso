// Hajókép nélkül: semleges helykitöltő (a logó hajója a vízen), ami kitölti a képnek szánt, `relative` dobozt.
// A doboz aránya 1:1 és 4:1 között bármi lehet: a kép `slice` módban vágódik, ezért a hajó a közepén van.
const WAVE = "q 20 -7 40 0 t 40 0 ".repeat(6)

export function BoatPlaceholder() {
  return (
    <span className="absolute inset-0 bg-brand-soft" aria-hidden="true">
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="block h-full w-full fill-brand-ink">
        <path d={`M-40 172 ${WAVE}V320 H-40 Z`} fillOpacity={0.08} />
        <g transform="translate(108.4 57.4) scale(.42)" fillOpacity={0.5}>
          <polygon points="216,126 216,264 282,264" />
          <polygon points="204,146 204,264 150,264" />
          <path d="M146 272 H290 L272 292 H164 Z" />
        </g>
        <path d={`M-40 188 ${WAVE}V320 H-40 Z`} fillOpacity={0.1} />
      </svg>
    </span>
  )
}
