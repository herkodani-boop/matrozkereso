"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { CalendarDays, Check, UserRound } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { askForPush } from "@/lib/push-client"
import { daysUntil } from "@/components/captain-home/use-captain-home-data"
import { EventWeatherPanel } from "@/components/captain-home/event-extras"
import { EventMeta } from "@/components/event-facts"
import { joinWithAnd } from "@/lib/event-format"
import { hungarianArticle } from "@/lib/notifications"
import { authorizedFetch, loadCrewPeople, type CrewTeam, type OtherBoatEvent, type PendingJoin, type ProfileGaps, type TeamInvitation } from "./crew-data"
import { BoatPlaceholder } from "@/components/boat-placeholder"

export const primaryButton =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand/90 focus-visible:outline-2 focus-visible:outline-brand-ink disabled:opacity-60"
export const secondaryButton =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-brand-ink disabled:opacity-60"
export const compactPrimary = primaryButton.replace("h-11", "h-10").replace("px-4", "px-3.5")
export const compactSecondary = secondaryButton.replace("h-11", "h-10").replace("px-4", "px-3.5")
export const groupHeading = "flex items-center gap-2 border-b border-border/70 bg-secondary/50 px-5 py-3 text-sm font-semibold text-muted-foreground"
export const rowClass = "flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border/70 px-5 py-4 last:border-b-0"

const shortMonthFormat = new Intl.DateTimeFormat("hu-HU", { month: "short" })
const weekdayFormat = new Intl.DateTimeFormat("hu-HU", { weekday: "long" })
const longDateFormat = new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long", day: "numeric" })
const monthFormat = new Intl.DateTimeFormat("hu-HU", { month: "long" })

export function toDate(dateKey: string) {
  return new Date(`${dateKey}T12:00:00`)
}

export function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export function weekday(dateKey: string) {
  return weekdayFormat.format(toDate(dateKey))
}

export function formatDateRange(startDate: string, endDate: string | null) {
  const start = longDateFormat.format(toDate(startDate))
  return endDate && endDate !== startDate ? `${start} – ${longDateFormat.format(toDate(endDate))}` : start
}

function shortMonth(date: Date) {
  return shortMonthFormat.format(date).replace(/\.$/, "")
}

// Ennyi napon túl a "N nap múlva" már nem mond semmit, ott a dátumot írjuk ki.
export const NEAR_DAYS = 14

// "ma", "holnap", "szombat", "9 nap múlva", távolabb a dátum ("május 8.").
export function relativeDay(dateKey: string) {
  const days = daysUntil(dateKey)
  if (days <= 0) return "ma"
  if (days === 1) return "holnap"
  if (days < 7) return weekday(dateKey)
  if (days < NEAR_DAYS) return `${days} nap múlva`
  return dayMonthFormat.format(toDate(dateKey))
}

const dayMonthFormat = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric" })

// A megjegyzés sortöréseit megtartjuk, a benne lévő linkeket kattinthatóvá tesszük
// (a versenynaptárból jövő eseményeknél ott a versenykiírás címe).
export function NoteText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g)
  return (
    <>
      {parts.map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="break-words font-medium text-brand-ink underline underline-offset-2">
            {part.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
          </a>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  )
}

// Csoport címe az időrendi listában: az idei hónapok külön ("December"), a későbbi évek eseményei
// egy évszám alatt ("2027"), hogy a ritka távoli eseményeknél ne legyen minden sornak saját fejléce.
export function monthGroupLabel(dateKey: string, now = new Date()) {
  const date = toDate(dateKey)
  return date.getFullYear() === now.getFullYear() ? capitalize(monthFormat.format(date)) : String(date.getFullYear())
}

export function DateBlock({ startDate, endDate, strong = false, muted = false }: { startDate: string | null; endDate?: string | null; strong?: boolean; muted?: boolean }) {
  const tone = strong ? "bg-brand text-white" : "bg-brand-soft text-brand-ink"
  if (!startDate) {
    return (
      <span className={`flex h-[52px] w-[60px] shrink-0 items-center justify-center rounded-lg ${tone}`} aria-hidden="true">
        <CalendarDays className="h-5 w-5" />
      </span>
    )
  }
  const start = toDate(startDate)
  const end = endDate && endDate !== startDate ? toDate(endDate) : null
  const day = end && end.getMonth() === start.getMonth() ? `${start.getDate()}–${end.getDate()}.` : `${start.getDate()}.`
  return (
    <time dateTime={startDate} className={`flex w-[60px] shrink-0 flex-col items-center rounded-lg py-1.5 ${tone} ${muted ? "opacity-60" : ""}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wider">{shortMonth(start)}</span>
      <span className={`font-bold leading-tight ${day.length > 4 ? "text-[15px]" : "text-xl"}`}>{day}</span>
    </time>
  )
}

export function BoatTag({ name, color }: { name: string; color?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary px-2.5 py-0.5 text-[13px] font-medium text-foreground/85">
      {color ? <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden="true" /> : null}
      {name}
    </span>
  )
}

export function GoingChip() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-[13px] font-semibold text-success-ink">
      <Check className="h-3.5 w-3.5" aria-hidden="true" />
      Mész
    </span>
  )
}

// Hiányos profil: bármelyik kezdőlap tetejére kerülhet, és eltűnik, ha a profil teljes. A kapitánytól a regisztráció
// nem kérdezi a tapasztalati szintet, ezért neki azt nem hiányoljuk.
export function ProfileBanner({ gaps, captain = false }: { gaps: ProfileGaps | null; captain?: boolean }) {
  if (!gaps) return null
  const missing = [gaps.name ? "a neved" : null, gaps.phone ? "a telefonszámod" : null, gaps.level && !captain ? "a tapasztalatod" : null].filter(Boolean) as string[]
  if (missing.length === 0) return null
  const list = joinWithAnd(missing)

  return (
    <section aria-labelledby="profile-banner" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-brand-orange/40 bg-brand-orange/10 px-5 py-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-card text-attention-ink">
        <UserRound className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-[999_1_260px]">
        <p id="profile-banner" className="font-semibold">Egészítsd ki a profilodat</p>
        <p className="mt-0.5 text-sm text-foreground/80">
          Hiányzik {list}. {captain ? "Ezek nélkül a csapatod és a jelentkezők nem tudnak elérni." : "Ezek nélkül a kapitány nehezen dönt, és nem tud elérni."}
        </p>
      </div>
      <Link href="/profil" className={primaryButton}>Profil kiegészítése</Link>
    </section>
  )
}

// Csapatok, ahová a meghívó linkről kérte a felvételét, és a kapitány még nem döntött.
export function PendingJoins({ requests }: { requests: PendingJoin[] }) {
  if (requests.length === 0) return null
  return (
    <section aria-label="Függő csatlakozások" className="flex flex-wrap gap-3">
      {requests.map((request) => (
        <div key={request.id} className="flex min-w-0 flex-[1_1_300px] items-center gap-3.5 rounded-2xl border border-border bg-card p-3.5">
          <span className="relative h-14 w-[72px] shrink-0 overflow-hidden rounded-lg bg-brand-soft">
            {request.imageUrl ? <Image src={request.imageUrl} alt="" fill sizes="72px" className="object-cover" /> : <BoatPlaceholder />}
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <p className="max-w-full truncate font-semibold">{request.boatName}</p>
            <span className="rounded-full bg-brand-orange/15 px-2.5 py-0.5 text-[13px] font-semibold text-attention-ink">Jóváhagyásra vár</span>
          </div>
        </div>
      ))}
    </section>
  )
}

// Csapatmeghívó: ez az első és legfontosabb teendő, ezért a köszöntés helyére kerül.
// Egyszerre egy meghívó látszik; a moreCount jelzi, hány vár még utána.
export function InvitationCard({ invitation, moreCount = 0, onDone }: { invitation: TeamInvitation; moreCount?: number; onDone: (accepted: boolean) => void }) {
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const days = Math.max(0, -daysUntil(invitation.createdAt.slice(0, 10)))
  const boat = invitation.boat

  async function act(kind: "accept" | "decline") {
    setBusy(kind)
    setError(null)
    try {
      const response = await authorizedFetch(kind === "accept" ? "/api/boat-team/accept" : "/api/boat-team/decline", {
        method: "POST",
        body: JSON.stringify({ token: invitation.token }),
      })
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!response.ok || !result.ok) throw new Error(result.error || "Nem sikerült elmenteni a válaszodat.")
      if (kind === "accept") void askForPush()
      onDone(kind === "accept")
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Nem sikerült elmenteni a válaszodat.")
      setBusy(null)
    }
  }

  return (
    <section aria-labelledby={`invite-${invitation.token}`} className="flex flex-wrap overflow-hidden rounded-2xl border-2 border-brand bg-card">
      <div className="relative min-h-[220px] min-w-0 flex-[1_1_320px] bg-brand-soft">
        {boat.imageUrl ? <Image src={boat.imageUrl} alt={`A ${boat.name} vitorlás`} fill sizes="(max-width: 768px) 100vw, 420px" className="object-cover" /> : <BoatPlaceholder />}
      </div>
      <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4 p-6 sm:p-8">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
            Meghívó · {days === 0 ? "ma" : `${days} napja`}
            {moreCount > 0 ? <span className="normal-case tracking-normal"> · és még {moreCount} meghívód van</span> : null}
          </p>
          <h1 id={`invite-${invitation.token}`} className="mt-1.5 text-2xl font-bold leading-tight tracking-tight sm:text-[30px]">
            {invitation.inviterName} meghívott {hungarianArticle(boat.name)} {boat.name} csapatába
          </h1>
          <p className="mt-1.5 text-muted-foreground">
            {[boat.type, boat.harbor, boat.crewCount > 0 ? `${boat.crewCount} csapattag` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <ul className="flex flex-col gap-2 text-[15px] text-foreground/85">
          {[
            "Látod a hajó összes eseményét, és jelezheted, mikor mész.",
            "A kapitány és a csapat látja a nevedet és az elérhetőségedet.",
            "Bármikor kiléphetsz a Csapataim oldalon.",
          ].map((line) => (
            <li key={line} className="flex gap-2.5">
              <Check className="mt-1 h-4 w-4 shrink-0 text-success-ink" aria-hidden="true" />
              {line}
            </li>
          ))}
        </ul>
        {invitation.upcomingEvents.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            Következő eseményeik: {invitation.upcomingEvents.map((event) => `${event.title} (${formatDateRange(event.startDate, event.endDate)})`).join(", ")}
          </p>
        ) : null}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={busy !== null} onClick={() => void act("accept")} className={`${primaryButton} h-12 px-6 text-[15px]`}>
            {busy === "accept" ? "Csatlakozás..." : "Elfogadom"}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => void act("decline")} className={`${secondaryButton} h-12 px-6 text-[15px]`}>
            {busy === "decline" ? "Mentés..." : "Most nem"}
          </button>
        </div>
      </div>
    </section>
  )
}

type Person = { id: string; name: string; avatarUrl: string | null }

// Akik jönnek az eseményre (a saját válaszon kívül), avatarral.
function useConfirmedPeople(eventId: string) {
  const [people, setPeople] = useState<Person[]>([])

  useEffect(() => {
    let active = true
    const load = async () => {
      const { data: rows, error } = await supabase.from("boat_event_attendees").select("user_id").eq("event_id", eventId).eq("status", "confirmed")
      if (error) throw error
      const ids = (rows ?? []).map((row) => String(row.user_id))
      if (ids.length === 0) return []
      const byId = await loadCrewPeople(ids)
      return ids.map((id) => ({
        id,
        name: byId.get(id)?.name || "Csapattag",
        avatarUrl: byId.get(id)?.avatarUrl ?? null,
      }))
    }
    load()
      .then((next) => {
        if (active) setPeople(next)
      })
      .catch((error) => console.error("Résztvevők betöltési hiba:", error))
    return () => {
      active = false
    }
  }, [eventId])

  return people
}

const AVATARS_SHOWN = 6

// A következő vitorlázás a matróz szemével: mikor, hol, milyen idő, mit írt a kapitány, kik jönnek.
export function NextSailingCard({
  event,
  team,
  compact = false,
  busy,
  onCancel,
  onDetails,
}: {
  event: OtherBoatEvent
  team: CrewTeam | null
  compact?: boolean
  busy: boolean
  onCancel: () => void
  onDetails: () => void
}) {
  const people = useConfirmedPeople(event.id)
  const shown = people.slice(0, AVATARS_SHOWN)
  const days = daysUntil(event.startDate)
  const start = toDate(event.startDate)

  return (
    <section aria-labelledby="next-sailing" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 id="next-sailing" className="text-base font-semibold">Következő vitorlázásod</h2>
          {/* Közeli eseménynél visszaszámlálás; távolinál a dátumblokk úgyis mutatja, mikor. */}
          {days < NEAR_DAYS ? (
            <span className="text-sm font-medium text-brand-ink">· {days <= 0 ? "ma" : days === 1 ? "holnap" : `${days} nap múlva`}</span>
          ) : null}
        </div>
        <GoingChip />
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <div className="w-[72px] shrink-0 rounded-xl bg-brand py-2.5 text-center text-white" aria-hidden="true">
          <div className="text-[13px] font-semibold uppercase tracking-widest text-white/85">{shortMonth(start)}</div>
          <div className="text-[30px] font-bold leading-tight">{start.getDate()}</div>
        </div>
        <div className="min-w-0 flex-[999_1_240px]">
          <h3 className="text-[22px] font-bold tracking-tight">{event.title}</h3>
          <p className="mt-1 text-muted-foreground">
            <EventMeta when={`${event.boatName} · ${weekday(event.startDate)}`} meetingTime={event.meetingTime} location={event.location} />
          </p>
          {event.note ? (
            <div className="mt-3 rounded-lg border border-border/70 bg-secondary/50 px-3.5 py-2.5 text-sm text-foreground/90">
              <p className="font-semibold">{team?.captainName ? `${team.captainName}, a kapitány megjegyzése` : "A kapitány megjegyzése"}</p>
              <p className="mt-1 whitespace-pre-line break-words"><NoteText text={event.note} /></p>
            </div>
          ) : null}
        </div>
      </div>

      {compact ? null : <EventWeatherPanel event={event} harbor={team?.harbor ?? ""} />}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3.5 border-t border-border/70 pt-4">
        <div className="flex items-center gap-2.5">
          {shown.length > 0 ? (
            <span className="flex items-center">
              {shown.map((person, index) => (
                <span
                  key={person.id}
                  title={person.name}
                  className={`relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-card bg-brand-soft text-xs font-semibold text-brand-ink ${index > 0 ? "-ml-2" : ""}`}
                >
                  {person.avatarUrl ? <Image src={person.avatarUrl} alt={person.name} fill sizes="32px" className="object-cover" /> : person.name.charAt(0).toUpperCase()}
                </span>
              ))}
            </span>
          ) : null}
          <span className="text-sm text-muted-foreground">{people.length > 0 ? `${people.length} fő megy, te is` : "Te mész"}</span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={busy} onClick={onCancel} className={secondaryButton}>
            {busy ? "Mentés..." : "Mégsem tudok menni"}
          </button>
          <button type="button" onClick={onDetails} className={primaryButton}>Részletek</button>
        </div>
      </div>
    </section>
  )
}

// Csapataim: hol vagyok csapattag, és ott mi vár rám.
export function TeamsCard({ teams, events, large = false }: { teams: CrewTeam[]; events: OtherBoatEvent[]; large?: boolean }) {
  if (teams.length === 0) return null

  const statusFor = (team: CrewTeam) => {
    const own = events.filter((event) => event.boatId === team.boatId)
    const awaiting = own.filter((event) => event.answer === "open").length
    const next = own.find((event) => event.answer === "confirmed")
    if (awaiting > 0) return `${awaiting} vár válaszra`
    if (next) return daysUntil(next.startDate) < NEAR_DAYS ? `${capitalize(relativeDay(next.startDate))} mész` : `Következő: ${relativeDay(next.startDate)}`
    return "Nincs közelgő esemény"
  }

  if (large && teams.length === 1) {
    const team = teams[0]
    return (
      <section aria-labelledby="crew-teams" className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
          <h2 id="crew-teams" className="text-base font-semibold">Csapataim</h2>
          <Link href={`/csapataim?hajo=${encodeURIComponent(team.boatId)}`} className="text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">Naptár és tagok</Link>
        </div>
        <div className="relative h-[120px] bg-brand-soft">
          {team.imageUrl ? <Image src={team.imageUrl} alt={`A ${team.name} vitorlás`} fill sizes="360px" className="object-cover" /> : <BoatPlaceholder />}
        </div>
        <div className="px-5 pb-5 pt-3.5">
          <p className="text-[17px] font-bold">{team.name}</p>
          <p className="text-sm text-muted-foreground">{[team.type, team.harbor].filter(Boolean).join(" · ")}</p>
          {team.captainName ? <p className="mt-2 text-sm text-foreground/80">Kapitány: {team.captainName}</p> : null}
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="crew-teams" className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
        <h2 id="crew-teams" className="text-base font-semibold">Csapataim</h2>
        <Link href="/csapataim" className="text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">Közös naptár</Link>
      </div>
      <ul>
        {teams.map((team) => {
          const status = statusFor(team)
          return (
            <li key={team.boatId} className="border-b border-border/70 last:border-b-0">
              <Link href={`/csapataim?hajo=${encodeURIComponent(team.boatId)}`} className="flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-secondary/60">
              <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-brand-soft">
                {team.imageUrl ? <Image src={team.imageUrl} alt="" fill sizes="64px" className="object-cover" /> : <BoatPlaceholder />}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-bold">
                  <span className="h-2 w-2 rounded-full" style={{ background: team.color }} aria-hidden="true" />
                  {team.name}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {[team.captainName ? `Kapitány: ${team.captainName}` : null, status].filter(Boolean).join(" · ")}
                </span>
              </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
