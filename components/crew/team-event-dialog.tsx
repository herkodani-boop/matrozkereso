"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Check, X } from "lucide-react"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EventFacts } from "@/components/event-facts"
import { getTodayKey } from "@/components/captain-home/use-captain-home-data"
import { EventWeatherPanel } from "@/components/captain-home/event-extras"
import { eventTypeLabel, givenName } from "@/lib/event-format"
import { NoteText, compactPrimary, compactSecondary, primaryButton, secondaryButton } from "./crew-ui"
import { attendance, myAnswer, type TeamEvent, type TeamPeople, type TeamView } from "./teams-data"
import { BoatPlaceholder } from "@/components/boat-placeholder"

// Egy csoportban ennyi név látszik; nagy (akár 30 fős) csapatnál a többi a "+N további" mögött.
const NAMES_SHOWN = 12

type Person = { id: string; name: string; avatarUrl: string | null }

function SmallAvatar({ person }: { person: Person }) {
  return person.avatarUrl ? (
    <Image src={person.avatarUrl} alt="" width={28} height={28} className="h-7 w-7 shrink-0 rounded-full object-cover" />
  ) : (
    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-ink">
      {person.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("")}
    </span>
  )
}

function PeopleGroup({ title, people, muted = false, meId }: { title: string; people: Person[]; muted?: boolean; meId: string | null }) {
  const [expanded, setExpanded] = useState(false)
  if (people.length === 0) return null
  const visible = expanded ? people : people.slice(0, NAMES_SHOWN)
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold">{title} ({people.length})</p>
      <ul className="flex flex-wrap gap-1.5">
        {visible.map((person) => (
          <li key={person.id} className={`inline-flex items-center gap-2 rounded-full bg-secondary py-1 pl-1 pr-3 text-sm ${muted ? "text-muted-foreground" : "font-medium"}`}>
            <SmallAvatar person={person} />
            {person.id === meId ? "Te" : person.name}
          </li>
        ))}
        {people.length > visible.length ? (
          <li>
            <button type="button" onClick={() => setExpanded(true)} className="inline-flex h-9 items-center rounded-full px-3 text-sm font-semibold text-brand-ink hover:bg-secondary">
              +{people.length - visible.length} további
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  )
}

// Egy csapatesemény részletei a "Csapataim" oldalon: itt lehet válaszolni is (a naptárból ide jut a felhasználó),
// a kapitány megjegyzése, az időjárás és a csapat válaszai csoportosítva. Az adat a már betöltött csapatadatból jön.
export function TeamEventDialog({
  item,
  userId,
  people,
  respondingId,
  onRespond,
  onClose,
}: {
  item: { event: TeamEvent; team: TeamView } | null
  userId: string | null
  people: TeamPeople
  respondingId: string | null
  onRespond: (event: TeamEvent, status: "confirmed" | "declined") => void
  onClose: () => void
}) {
  if (!item) return null
  const { event, team } = item
  const todayKey = getTodayKey()
  const past = (event.endDate ?? event.startDate) < todayKey
  const answer = myAnswer(event, userId)
  const busy = respondingId === event.id
  const captain = team.members.find((member) => member.isCaptain)
  const memberById = new Map(team.members.map((member) => [member.id, member]))
  const toPerson = (id: string): Person => {
    const member = memberById.get(id)
    return { id, name: member?.name ?? people[id]?.name ?? "Résztvevő", avatarUrl: member?.avatarUrl ?? people[id]?.avatarUrl ?? null }
  }
  // A saját név elöl, a többi névsorban.
  const sorted = (ids: string[]) =>
    ids.map(toPerson).sort((first, second) => (first.id === userId ? -1 : second.id === userId ? 1 : first.name.localeCompare(second.name, "hu")))
  const { confirmed, declined, unanswered } = attendance(event, team.members)

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent showCloseButton={false} className="max-w-lg gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg">
        <div className="relative h-32 w-full shrink-0 bg-brand-soft">
          {team.imageUrl ? <Image src={team.imageUrl} alt="" fill sizes="(max-width: 640px) 100vw, 512px" className="object-cover" /> : <BoatPlaceholder />}
          <DialogClose className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-card text-foreground shadow-sm transition-colors hover:bg-secondary">
            <X className="h-5 w-5" aria-hidden="true" />
            <span className="sr-only">Bezárás</span>
          </DialogClose>
        </div>

        <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto p-5 sm:p-6">
          <DialogHeader className="gap-1">
            <p className="text-sm font-semibold text-brand-ink">{[team.name, eventTypeLabel(event.type)].filter(Boolean).join(" · ")}</p>
            <DialogTitle className="text-balance text-2xl font-bold leading-tight tracking-tight">{event.title}</DialogTitle>
            <DialogDescription className="sr-only">Az esemény részletei, a válaszod és a csapat válaszai</DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-border px-4 py-1">
            <EventFacts startDate={event.startDate} endDate={event.endDate} meetingTime={event.meetingTime} location={event.location} />
          </div>

          {team.own ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 text-brand-ink">
              <p className="text-sm font-medium">A te eseményed: a résztvevőket és a részleteket a Hajóm oldalon kezeled.</p>
              <Link href={`/kapitany-dashboard?esemeny=${encodeURIComponent(event.id)}`} className={compactPrimary}>Kezelés</Link>
            </div>
          ) : past ? (
            <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">Ez az esemény már elmúlt.</p>
          ) : answer === "open" ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-brand-orange/30 bg-brand-orange/[0.1] p-4">
              <p className="text-[17px] font-semibold">Ott leszel?</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={respondingId !== null} onClick={() => onRespond(event, "confirmed")} className={`${primaryButton} h-12 text-base`}>
                  {busy ? "Mentés..." : "Megyek"}
                </button>
                <button type="button" disabled={respondingId !== null} onClick={() => onRespond(event, "declined")} className={`${secondaryButton} h-12 text-base`}>
                  Nem megyek
                </button>
              </div>
            </div>
          ) : answer === "confirmed" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-success-soft px-4 py-3">
              <p className="flex items-center gap-2 font-semibold text-success-ink">
                <Check className="h-4 w-4" aria-hidden="true" />
                Mész
              </p>
              <button type="button" disabled={respondingId !== null} onClick={() => onRespond(event, "declined")} className={compactSecondary}>
                {busy ? "Mentés..." : "Mégsem tudok menni"}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary px-4 py-3">
              <p className="font-semibold text-muted-foreground">Nem mész</p>
              <button type="button" disabled={respondingId !== null} onClick={() => onRespond(event, "confirmed")} className={compactSecondary}>
                {busy ? "Mentés..." : "Mégis megyek"}
              </button>
            </div>
          )}

          {event.note ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-muted-foreground">{captain ? `${givenName(captain.name)} megjegyzése` : "A kapitány megjegyzése"}</p>
              <p className="whitespace-pre-line rounded-xl bg-secondary px-4 py-3 text-[15px] leading-relaxed">
                <NoteText text={event.note} />
              </p>
            </div>
          ) : null}

          {!past ? <EventWeatherPanel event={{ startDate: event.startDate, location: event.location }} harbor={team.harbor} /> : null}

          <div className="flex flex-col gap-3.5">
            {confirmed.length === 0 && declined.length === 0 ? <p className="text-sm text-muted-foreground">Még senki nem válaszolt.</p> : null}
            <PeopleGroup title={past ? "Ott volt" : team.own ? "Jön" : "Megy"} people={sorted(confirmed)} meId={userId} />
            <PeopleGroup title={past ? "Nem volt ott" : team.own ? "Nem jön" : "Nem megy"} people={sorted(declined)} muted meId={userId} />
            {!past ? <PeopleGroup title="Még nem válaszolt" people={sorted(unanswered)} muted meId={userId} /> : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
