"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Check, X } from "lucide-react"
import { captainToldText } from "@/components/crew/answer-toast"
import { EventFacts } from "@/components/event-facts"
import { primaryButton, secondaryButton } from "@/components/crew/crew-ui"
import { Skeleton } from "@/components/ui/skeleton"
import { capitalizeFirst, eventTypeLabel, formatEventDays, formatMeetingTime, joinWithAnd } from "@/lib/event-format"
import type { CaptainTold } from "@/lib/attendance-letters"
import { canActAutomatically } from "@/lib/automatic-action"

type Answer = "confirmed" | "declined"
type EventData = { title: string; type: string; startDate: string; endDate: string | null; meetingTime: string | null; location: string; boatName: string }
type AnswerData = {
  answer: Answer | "open"
  told: CaptainTold
  event: EventData
  captainName: string
  goingCount: number
  going: { name: string; avatarUrl: string | null }[]
  others: { token: string; event: EventData }[]
}

async function send(token: string, answer: Answer | null): Promise<AnswerData> {
  const response = await fetch("/api/events/answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, answer }) })
  const result = (await response.json().catch(() => ({}))) as Partial<AnswerData> & { ok?: boolean; error?: string }
  if (!response.ok || !result.ok) throw new Error(result.error || "A válaszodat most nem sikerült elmenteni. Próbáld újra.")
  return result as AnswerData
}

// "Dániel, Gergő és Réka is megy." / "Dániel, Gergő, Réka és még 3 fő megy." Aki nem megy, annak az "is" nem illik ide.
function goingText(people: { name: string }[], count: number, declined: boolean) {
  const names = people.slice(0, 3).map((person) => person.name)
  const rest = count - names.length
  if (rest > 0) return `${names.join(", ")} és még ${rest} fő megy.`
  return `${joinWithAnd(names)}${declined ? "" : " is"} megy.`
}

export function MailAnswer({ token }: { token: string }) {
  const searchParams = useSearchParams()
  const [data, setData] = useState<AnswerData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<Answer | null>(null)
  const started = useRef(false)

  // A levélben megnyomott gomb válaszát az oldal menti, nem maga a link: a levélszűrők megnyitják a linkeket, és
  // így nem tudnak válaszolni a címzett helyett.
  useEffect(() => {
    if (started.current) return
    started.current = true
    const wanted = searchParams.get("v")
    const answer = wanted === "megyek" ? "confirmed" : wanted === "nem" ? "declined" : null
    send(token, answer && canActAutomatically() ? answer : null)
      .then((result) => {
        setData(result)
        // Frissítéskor vagy a könyvjelzőből megnyitva ne írja felül a későbbi válaszát.
        window.history.replaceState(null, "", window.location.pathname)
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "A válaszodat most nem sikerült elmenteni."))
  }, [token, searchParams])

  async function change(answer: Answer) {
    if (busy) return
    setBusy(answer)
    setError(null)
    try {
      setData(await send(token, answer))
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : "A válaszodat most nem sikerült elmenteni.")
    } finally {
      setBusy(null)
    }
  }

  if (!data) {
    return error ? (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-2xl font-bold tracking-tight">Ezt nem tudtuk elmenteni</h1>
        <p role="alert" className="text-muted-foreground">{error}</p>
        <Link href="/csapataim" className={primaryButton}>Csapataim megnyitása</Link>
      </div>
    ) : (
      <div role="status" aria-label="A válaszod mentése" className="flex flex-col gap-4">
        <Skeleton className="mx-auto h-14 w-14 rounded-full" />
        <Skeleton className="mx-auto h-8 w-56" />
        <Skeleton className="h-52 w-full rounded-2xl" />
      </div>
    )
  }

  const { answer, event, captainName } = data
  return (
    <div className="flex flex-col gap-5">
      <div role="status" className="flex flex-col items-center gap-2.5 text-center">
        {answer === "open" ? null : (
          <span className={`flex h-14 w-14 items-center justify-center rounded-full ${answer === "confirmed" ? "bg-success-soft text-success-ink" : "bg-secondary text-muted-foreground"}`}>
            {answer === "confirmed" ? <Check className="h-7 w-7" aria-hidden="true" /> : <X className="h-7 w-7" aria-hidden="true" />}
          </span>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{answer === "confirmed" ? "Elmentettük, mész" : answer === "declined" ? "Elmentettük, nem mész" : "Ott leszel?"}</h1>
        {answer === "open" ? null : <p className="text-muted-foreground">{captainName} {captainToldText[data.told]}</p>}
      </div>

      <section aria-label={event.title} className="rounded-2xl border border-border bg-card px-4 py-1">
        <div className="border-b border-border/70 py-3">
          <h2 className="text-lg font-bold">{event.title}</h2>
          <p className="text-sm text-muted-foreground">{[event.boatName, eventTypeLabel(event.type)].filter(Boolean).join(" · ")}</p>
        </div>
        <EventFacts startDate={event.startDate} endDate={event.endDate} meetingTime={event.meetingTime} location={event.location} />
      </section>

      {data.going.length > 0 ? (
        <div className="flex items-center gap-3">
          <span className="flex shrink-0" aria-hidden="true">
            {data.going.slice(0, 3).map((person, index) => (
              <span key={index} className={`relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-background bg-brand-soft text-[13px] font-semibold text-brand-ink ${index > 0 ? "-ml-2" : ""}`}>
                {person.avatarUrl ? <Image src={person.avatarUrl} alt="" fill sizes="36px" className="object-cover" /> : person.name.charAt(0)}
              </span>
            ))}
          </span>
          <p className="text-[15px] text-foreground/85">{goingText(data.going, data.goingCount, answer === "declined")}</p>
        </div>
      ) : null}

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      {answer === "open" ? (
        <AnswerButtons busy={busy} onAnswer={(next) => void change(next)} />
      ) : (
        <button type="button" disabled={busy !== null} onClick={() => void change(answer === "confirmed" ? "declined" : "confirmed")} className={`${secondaryButton} h-12 text-[15px] text-brand-ink`}>
          {busy ? "Mentés..." : answer === "confirmed" ? "Mégsem tudok menni" : "Mégis megyek"}
        </button>
      )}

      {data.others.map((other) => <OtherEvent key={other.token} token={other.token} event={other.event} />)}

      <Link href="/csapataim" className="inline-flex h-11 items-center justify-center self-center px-4 text-[15px] font-semibold text-brand-ink underline-offset-4 hover:underline">A csapat összes eseménye</Link>
    </div>
  )
}

function AnswerButtons({ busy, onAnswer }: { busy: Answer | null; onAnswer: (answer: Answer) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" disabled={busy !== null} onClick={() => onAnswer("confirmed")} className={`${primaryButton} h-12 text-base`}>{busy === "confirmed" ? "Mentés..." : "Megyek"}</button>
      <button type="button" disabled={busy !== null} onClick={() => onAnswer("declined")} className={`${secondaryButton} h-12 text-base text-brand-ink`}>{busy === "declined" ? "Mentés..." : "Nem megyek"}</button>
    </div>
  )
}

// Ha már itt van, a többi megválaszolatlan eseményre is egy koppintással felelhet.
function OtherEvent({ token, event }: { token: string; event: EventData }) {
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [busy, setBusy] = useState<Answer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const meeting = formatMeetingTime(event.meetingTime)

  async function save(next: Answer) {
    setBusy(next)
    setError(null)
    try {
      await send(token, next)
      setAnswer(next)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "A válaszodat most nem sikerült elmenteni.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label={event.title} className="flex flex-col gap-3 rounded-2xl border border-brand-orange/30 bg-brand-orange/[0.1] p-4">
      <div>
        <p className="text-[13px] font-semibold text-attention-ink">{answer ? "Elmentettük" : "Ez is vár a válaszodra"}</p>
        <h2 className="text-[17px] font-semibold">{event.title}</h2>
        <p className="text-[15px] text-foreground/80">{[capitalizeFirst(formatEventDays(event.startDate, event.endDate)), meeting ? `találkozó ${meeting}` : null, event.location].filter(Boolean).join(" · ")}</p>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {answer ? (
        <div role="status" className="flex items-center justify-between gap-3">
          <p className="font-semibold">{answer === "confirmed" ? "Mész" : "Nem mész"}</p>
          <button type="button" disabled={busy !== null} onClick={() => void save(answer === "confirmed" ? "declined" : "confirmed")} className="inline-flex h-11 items-center px-2 text-[15px] font-semibold text-brand-ink">
            {busy ? "Mentés..." : answer === "confirmed" ? "Mégsem tudok" : "Mégis megyek"}
          </button>
        </div>
      ) : (
        <AnswerButtons busy={busy} onAnswer={(next) => void save(next)} />
      )}
    </section>
  )
}
