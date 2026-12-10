import { CalendarDays, Clock, MapPin } from "lucide-react"
import { capitalizeFirst, formatEventDays, formatMeetingTime, mapUrl } from "@/lib/event-format"

const row = "flex min-h-12 items-center gap-3 border-b border-border/70 py-2 text-base last:border-b-0"
const icon = "h-5 w-5 shrink-0 text-brand-ink"

// Mikor lesz, mikor találkozunk és hol: ugyanígy az eseményablakban és a levélből nyíló oldalon.
export function EventFacts({ startDate, endDate, meetingTime, location }: { startDate: string; endDate: string | null; meetingTime: string | null; location: string }) {
  const meeting = formatMeetingTime(meetingTime)
  return (
    <ul>
      <li className={row}>
        <CalendarDays className={icon} aria-hidden="true" />
        {capitalizeFirst(formatEventDays(startDate, endDate))}
      </li>
      {meeting ? (
        <li className={`${row} font-semibold`}>
          <Clock className={icon} aria-hidden="true" />
          Találkozó {meeting}-kor
        </li>
      ) : null}
      {location ? (
        <li className={row}>
          <MapPin className={icon} aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">{location}</span>
          <a href={mapUrl(location)} target="_blank" rel="noopener noreferrer" className="-my-2 inline-flex h-11 shrink-0 items-center text-[15px] font-semibold text-brand-ink underline underline-offset-4">
            Térkép
          </a>
        </li>
      ) : null}
    </ul>
  )
}

// Egy sorban a listákhoz: "Szombat · találkozó 8:00 · Balatonfüred"
export function EventMeta({ when, meetingTime, location }: { when: string; meetingTime: string | null; location: string }) {
  const meeting = formatMeetingTime(meetingTime)
  return (
    <>
      {when}
      {meeting ? <> · <span className="font-semibold text-foreground">találkozó {meeting}</span></> : null}
      {location ? ` · ${location}` : null}
    </>
  )
}
