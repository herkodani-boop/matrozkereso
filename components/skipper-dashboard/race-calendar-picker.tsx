"use client"

import { useEffect, useMemo, useState } from "react"
import { CalendarCheck, CalendarDays, ChevronLeft, ExternalLink, MapPin, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { isSameBoatClass, yardstickGroups } from "@/lib/boat-classes"
import { isBigBoatRace, isRaceAlreadyAdded, type RaceCalendarEntry } from "@/lib/race-calendar"
import { formatEventDate } from "./format-utils"

type CalendarResponse = { year: number; source: "live" | "snapshot"; fetchedAt?: string; races: RaceCalendarEntry[] }

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; races: RaceCalendarEntry[]; snapshotDate: string | null }

const monthFormat = new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long" })

function getTodayKey() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
}

function formatRaceDate(race: RaceCalendarEntry) {
  return race.oneDay ? formatEventDate(race.startDate) : `${formatEventDate(race.startDate)} – ${formatEventDate(race.endDate)}`
}

// Évenként egyszer töltjük be, a panel újranyitásakor nem kérjük le újra. A sikertelen évet újrapróbáljuk.
const calendarRequests = new Map<number, Promise<CalendarResponse | null>>()

function loadCalendarYear(year: number) {
  let request = calendarRequests.get(year)
  if (!request) {
    request = fetch(`/api/race-calendar?year=${year}`)
      .then(async (response) => (response.ok ? ((await response.json()) as CalendarResponse) : null))
      .catch(() => null)
      .then((calendar) => {
        if (!calendar) calendarRequests.delete(year)
        return calendar
      })
    calendarRequests.set(year, request)
  }
  return request
}

function buildLoadState(calendars: CalendarResponse[]): LoadState {
  const todayKey = getTodayKey()
  const snapshot = calendars.find((calendar) => calendar.source === "snapshot")
  return {
    status: "ready",
    races: calendars
      .flatMap((calendar) => calendar.races)
      // Az űrlap múltbeli kezdődátumot nem fogad el, ezért a már elkezdett versenyeket sem kínáljuk.
      .filter((race) => race.startDate >= todayKey)
      .sort((first, second) => first.startDate.localeCompare(second.startDate)),
    snapshotDate: snapshot?.fetchedAt ? formatEventDate(snapshot.fetchedAt.slice(0, 10)) : null,
  }
}

// Szűrés a kapitány hajójára: a hajó osztályának versenyei és a Yardstick-versenyek. A választást a böngésző megjegyzi,
// mert a szezon tervezésekor sokszor egymás után nyitják meg a listát.
type BoatFilters = { ownClass: boolean; yardstick: boolean }
const FILTERS_KEY = "matrozkereso:race-calendar-filters"

function readBoatFilters(): BoatFilters {
  try {
    const saved = JSON.parse(window.localStorage.getItem(FILTERS_KEY) ?? "null") as Partial<BoatFilters> | null
    return { ownClass: saved?.ownClass === true, yardstick: saved?.yardstick === true }
  } catch {
    return { ownClass: false, yardstick: false }
  }
}

function saveBoatFilters(filters: BoatFilters) {
  try {
    window.localStorage.setItem(FILTERS_KEY, JSON.stringify(filters))
  } catch {
    // Privát ablakban vagy tiltott tárolásnál csak nem jegyezzük meg.
  }
}

export function RaceCalendarPicker({
  onSelect,
  onClose,
  boatType,
  existingEvents = [],
}: {
  onSelect: (race: RaceCalendarEntry) => void
  onClose: () => void
  // A hajó már felvett eseményei: a naptárban megjelöljük, melyik versenyt vette már fel a kapitány.
  existingEvents?: { title: string; startDate: string; details: string }[]
  // A kapitány hajójának típusa (például „70-es cirkáló”); ha a naptárban is szerepel, szűrni lehet rá.
  boatType?: string | null
}) {
  const [state, setState] = useState<LoadState>({ status: "loading" })
  const [query, setQuery] = useState("")
  // A kishajós és ifjúsági versenyekre nem keresnek legénységet, ezért alapból nem mutatjuk őket; a keresés mindent néz.
  const [showSmallBoats, setShowSmallBoats] = useState(false)
  const [boatFilters, setBoatFilters] = useState<BoatFilters>(readBoatFilters)
  const updateBoatFilters = (change: Partial<BoatFilters>) => {
    const next = { ...boatFilters, ...change }
    setBoatFilters(next)
    saveBoatFilters(next)
  }

  // Az idei és a jövő évi naptárat külön töltjük: amelyik előbb megjön, azt már mutatjuk,
  // így egy lassú vagy elérhetetlen év nem tartja vissza a másikat.
  useEffect(() => {
    let active = true
    const currentYear = new Date().getFullYear()
    const years = [currentYear, currentYear + 1]
    const loaded: CalendarResponse[] = []
    let settled = 0

    for (const year of years) {
      void loadCalendarYear(year).then((calendar) => {
        if (!active) return
        settled += 1
        if (calendar) loaded.push(calendar)
        if (loaded.length > 0) setState(buildLoadState(loaded))
        else if (settled === years.length) setState({ status: "error" })
      })
    }

    return () => {
      active = false
    }
  }, [])

  const smallBoatRaces = useMemo(
    () => new Set(state.status === "ready" ? state.races.filter((race) => !isBigBoatRace(race)).map((race) => race.id) : []),
    [state],
  )

  // A hajó osztálya a naptár írásmódjával, versenyenként (ahol kiírták), és a Yardstick-csoportok versenyenként.
  // A Yardstick-csoportot nem kérjük el a kapitánytól, ezért a szűrő minden Yardstick-versenyt mutat.
  const ownClassByRace = useMemo(() => {
    const byRace = new Map<number, string>()
    if (state.status !== "ready" || !boatType?.trim()) return byRace
    for (const race of state.races) {
      const name = race.boatClasses.find((boatClass) => isSameBoatClass(boatType, boatClass))
      if (name) byRace.set(race.id, name)
    }
    return byRace
  }, [state, boatType])
  const yardstickByRace = useMemo(() => {
    const byRace = new Map<number, string[]>()
    if (state.status !== "ready") return byRace
    for (const race of state.races) {
      const groups = yardstickGroups(race.boatClasses)
      if (groups.length > 0) byRace.set(race.id, groups)
    }
    return byRace
  }, [state])
  const ownClassName = ownClassByRace.values().next().value ?? null
  const ownClassFilter = boatFilters.ownClass && ownClassByRace.size > 0
  const yardstickFilter = boatFilters.yardstick && yardstickByRace.size > 0

  const groups = useMemo(() => {
    if (state.status !== "ready") return []
    const needle = query.trim().toLocaleLowerCase("hu")
    const textMatches = needle
      ? state.races.filter((race) =>
          [race.title, race.location, race.host ?? "", ...race.boatClasses].some((value) =>
            value.toLocaleLowerCase("hu").includes(needle),
          ),
        )
      : state.races.filter((race) => showSmallBoats || !smallBoatRaces.has(race.id) || ownClassByRace.has(race.id))
    // Ha egyik szűrő sincs bekapcsolva, minden verseny látszik; ha van, a bekapcsoltak bármelyikébe tartozók.
    const matches =
      ownClassFilter || yardstickFilter
        ? textMatches.filter(
            (race) => (ownClassFilter && ownClassByRace.has(race.id)) || (yardstickFilter && yardstickByRace.has(race.id)),
          )
        : textMatches

    // A hajó osztályának versenyei elöl, külön csoportban (időrendben); a többi hónaponként. Ha csak a saját osztály
    // szűrője van bekapcsolva, minden verseny ebbe tartozna, ott maradnak a hónapok.
    const prioritize = ownClassByRace.size > 0 && !(ownClassFilter && !yardstickFilter)
    const ownClassRaces = prioritize ? matches.filter((race) => ownClassByRace.has(race.id)) : []
    const byMonth = new Map<string, RaceCalendarEntry[]>()
    for (const race of matches) {
      if (prioritize && ownClassByRace.has(race.id)) continue
      const key = race.startDate.slice(0, 7)
      byMonth.set(key, [...(byMonth.get(key) ?? []), race])
    }
    return [
      ...(ownClassRaces.length > 0 ? [{ label: `A hajód osztálya · ${ownClassName}`, races: ownClassRaces }] : []),
      ...Array.from(byMonth, ([key, races]) => ({
        label: monthFormat.format(new Date(`${key}-01T12:00:00`)),
        races,
      })),
    ]
  }, [state, query, showSmallBoats, smallBoatRaces, ownClassFilter, ownClassByRace, ownClassName, yardstickFilter, yardstickByRace])
  const addedRaces = useMemo(
    () => new Set(state.status === "ready" ? state.races.filter((race) => isRaceAlreadyAdded(race, existingEvents)).map((race) => race.id) : []),
    [state, existingEvents],
  )

  // A verseny alatti címkék: a hajó osztálya (ha kiírták), a Yardstick-csoportok (ha a szűrő be van kapcsolva), és ha a
  // keresés egy hajóosztályra illik, az is, mert a verseny nevéből ez nem derül ki.
  const needle = query.trim().toLocaleLowerCase("hu")
  const raceTags = (race: RaceCalendarEntry) => {
    const ownClass = ownClassByRace.get(race.id)
    const yardstick = yardstickFilter ? yardstickByRace.get(race.id) : undefined
    const searched = needle
      ? race.boatClasses.filter((boatClass) => boatClass !== ownClass && boatClass.toLocaleLowerCase("hu").includes(needle))
      : []
    return [
      ...(ownClass ? [{ label: ownClass, own: true }] : []),
      ...(yardstick ? [{ label: ["Yardstick", yardstick.filter(Boolean).join(", ")].filter(Boolean).join(" "), own: false }] : []),
      ...searched.map((label) => ({ label, own: true })),
    ]
  }

  return (
    // A szülő görgeti a tartalmat; a keresősáv ehhez ragad, így hosszú listánál is kéznél van.
    <div>
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-popover px-3 py-3 sm:px-4">
        <Button type="button" variant="ghost" size="sm" onClick={onClose} className="shrink-0 gap-1 px-2">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Vissza
        </Button>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            // A panel az eseményűrlapon belül van: Enterre ne mentse el az eseményt.
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault()
            }}
            placeholder="Név, helyszín, rendező, hajóosztály"
            aria-label="Verseny keresése"
            autoFocus
            className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-brand-ink"
          />
        </div>
      </div>

      <div>
        {state.status === "ready" && ownClassName ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border-b border-border/60 px-3 py-2 text-sm text-foreground sm:px-4">
            <input
              type="checkbox"
              checked={boatFilters.ownClass}
              onChange={(event) => updateBoatFilters({ ownClass: event.target.checked })}
              className="h-4 w-4 shrink-0 rounded border-border accent-accent"
            />
            <span>
              A hajód osztálya: <span className="font-semibold">{ownClassName}</span> ({ownClassByRace.size})
            </span>
          </label>
        ) : null}
        {state.status === "ready" && yardstickByRace.size > 0 ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border-b border-border/60 px-3 py-2 text-sm text-foreground sm:px-4">
            <input
              type="checkbox"
              checked={boatFilters.yardstick}
              onChange={(event) => updateBoatFilters({ yardstick: event.target.checked })}
              className="h-4 w-4 shrink-0 rounded border-border accent-accent"
            />
            <span>Yardstick-versenyek ({yardstickByRace.size})</span>
          </label>
        ) : null}
        {yardstickFilter ? (
          <p className="border-b border-border/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground sm:px-4">
            Minden Yardstick-versenyt mutatunk, a csoportodtól függetlenül. A versenynél látod, mely csoportokat írták ki.
          </p>
        ) : null}
        {state.status === "ready" && !needle && smallBoatRaces.size > 0 ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border-b border-border/60 px-3 py-2 text-sm text-foreground sm:px-4">
            <input
              type="checkbox"
              checked={showSmallBoats}
              onChange={(event) => setShowSmallBoats(event.target.checked)}
              className="h-4 w-4 shrink-0 rounded border-border accent-accent"
            />
            Kishajós és ifjúsági versenyek is ({smallBoatRaces.size})
          </label>
        ) : null}
        {state.status === "loading" ? (
          <p role="status" className="p-4 text-sm text-muted-foreground">Versenynaptár betöltése…</p>
        ) : state.status === "error" ? (
          <p role="alert" className="p-4 text-sm text-destructive">
            A versenynaptár most nem érhető el. Az esemény adatait kézzel is megadhatod.
          </p>
        ) : groups.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {query.trim()
              ? "Nincs a keresésnek megfelelő verseny."
              : ownClassFilter || yardstickFilter
                ? "Nincs a szűrésnek megfelelő verseny."
                : "Nincs közelgő verseny a naptárban."}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.label}>
              <p className="bg-secondary/60 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:px-4">
                {group.label}
              </p>
              <ul>
                {group.races.map((race) => (
                  <li key={race.id} className="flex items-start gap-3 border-b border-border/60 px-3 py-3 last:border-b-0 sm:px-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">{race.title}</p>
                      {addedRaces.has(race.id) ? (
                        <p className="mt-1 inline-flex items-center gap-1 rounded bg-success-soft px-1.5 py-0.5 text-[11px] font-semibold text-success-ink">
                          <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Már felvetted
                        </p>
                      ) : null}
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatRaceDate(race)}
                        </span>
                        {race.location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            {race.location}
                          </span>
                        ) : null}
                        {race.category && race.category !== "Verseny" ? <span>{race.category}</span> : null}
                        {smallBoatRaces.has(race.id) ? (
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">Kishajós, ifjúsági</span>
                        ) : null}
                      </p>
                      {race.host ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{race.host}</p> : null}
                      {raceTags(race).length > 0 ? (
                        <p className="mt-1 flex flex-wrap gap-1">
                          {raceTags(race).map((tag) => (
                            <span
                              key={tag.label}
                              className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${tag.own ? "bg-brand-soft text-brand-ink" : "bg-secondary text-muted-foreground"}`}
                            >
                              {tag.label}
                            </span>
                          ))}
                        </p>
                      ) : null}
                      <a
                        href={race.detailsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-ink underline-offset-2 hover:underline"
                      >
                        Kiírás és részletek
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={addedRaces.has(race.id) ? "ghost" : "outline"}
                      onClick={() => onSelect(race)}
                      className="shrink-0"
                    >
                      {addedRaces.has(race.id) ? "Újra" : "Kiválasztás"}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground sm:px-4">
        Forrás: MVSZ versenynaptár (hunsail.hu)
        {state.status === "ready" && state.snapshotDate ? ` · ${state.snapshotDate}-i állapot` : ""}
      </p>
    </div>
  )
}
