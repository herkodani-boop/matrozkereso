"use client"

import { Trophy } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PlaceInput } from "@/components/place-input"
import { DatePicker } from "@/components/ui/date-picker"
import { Label } from "@/components/ui/label"
import { nextDigestLabel } from "@/lib/event-format"
import { getTodayKey, isSoon } from "@/components/skipper-dashboard/format-utils"
import { RaceCalendarPicker } from "@/components/skipper-dashboard/race-calendar-picker"
import { EventTypeSelector } from "@/components/skipper-dashboard/event-type-selector"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { EventActions } from "@/components/skipper-dashboard/use-event-actions"

export function NewEventDialog({
  data,
  eventActions,
}: {
  data: DashboardData
  eventActions: EventActions
}) {
  const { boat, activeCrewCount } = data
  const {
    isNewEventModalOpen,
    setIsNewEventModalOpen,
    eventSaveMode,
    newEventForm,
    setNewEventForm,
    isRaceCalendarOpen,
    setIsRaceCalendarOpen,
    selectedCalendarRace,
    eventErrors,
    applyRaceFromCalendar,
    resetNewEventForm,
    clearEventError,
    handleCreateEvent,
  } = eventActions

  return (
    <Dialog open={isNewEventModalOpen} disablePointerDismissal onOpenChange={(open) => {
      setIsNewEventModalOpen(open)
      if (!open) {
        resetNewEventForm()
      }
    }}>
      {/* Fix fejléc és gombsor, köztük görgethető tartalom: így kis kijelzőn sem lóg ki a mentés gomb. */}
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-h-[calc(100dvh-3rem)] sm:max-w-2xl">
        <form noValidate onSubmit={handleCreateEvent} className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-border px-5 py-4 pr-12 sm:px-6 sm:py-5">
            <DialogHeader className="gap-1.5">
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {isRaceCalendarOpen ? "Verseny kiválasztása" : "Új esemény hozzáadása"}
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                {isRaceCalendarOpen
                  ? "Válassz a szövetségi versenynaptárból, az esemény adatai automatikusan kitöltődnek."
                  : "Hirdetést is kapcsolhatsz hozzá, a csapatod pedig jelezheti, hogy jön-e."}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {isRaceCalendarOpen ? (
            <RaceCalendarPicker onSelect={applyRaceFromCalendar} onClose={() => setIsRaceCalendarOpen(false)} boatType={boat?.type} />
          ) : (
          <div className="grid grid-cols-1 gap-5 px-5 py-5 sm:px-6 md:grid-cols-2">
            <div className="space-y-1.5 md:col-span-2">
              <Label id="event-type-label">Esemény típusa</Label>
              <EventTypeSelector
                labelId="event-type-label"
                value={newEventForm.type}
                onChange={(type) => setNewEventForm((prev) => ({ ...prev, type }))}
              />
            </div>

            {newEventForm.type === "Verseny" ? (
              <div className="space-y-2 md:col-span-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 w-full justify-start gap-2 whitespace-normal py-2 text-left"
                  onClick={() => setIsRaceCalendarOpen(true)}
                >
                  <Trophy className="h-4 w-4 shrink-0 text-brand-ink" aria-hidden="true" />
                  {selectedCalendarRace ? "Másik verseny választása a versenynaptárból" : "Kiválasztás a szövetségi versenynaptárból"}
                </Button>
                {selectedCalendarRace ? (
                  <p role="status" className="text-xs text-muted-foreground">
                    Kitöltve a versenynaptárból: {selectedCalendarRace.title}. Az adatokat szabadon módosíthatod.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="event-title">Esemény megnevezése</Label>
              <Input
                id="event-title"
                value={newEventForm.title}
                onChange={(event) => {
                  setNewEventForm((prev) => ({ ...prev, title: event.target.value }))
                  clearEventError("title")
                }}
                placeholder="Pl. Balaton-felvezető verseny"
                className="h-11"
                aria-invalid={!!eventErrors.title}
              />
              {eventErrors.title ? <p className="text-sm text-destructive" role="alert">{eventErrors.title}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-start-date">Kezdő nap</Label>
              <DatePicker
                id="event-start-date"
                min={getTodayKey()}
                value={newEventForm.startDate}
                onChange={(value) => {
                  setNewEventForm((prev) => ({ ...prev, startDate: value }))
                  clearEventError("startDate")
                }}
                aria-invalid={!!eventErrors.startDate}
              />
              {eventErrors.startDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.startDate}</p> : null}
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="event-multi-day"
                  type="checkbox"
                  checked={!newEventForm.oneDay}
                  onChange={(event) => {
                    setNewEventForm((prev) => ({
                      ...prev,
                      oneDay: !event.target.checked,
                      endDate: event.target.checked ? prev.endDate : "",
                    }))
                    clearEventError("endDate")
                  }}
                  className="h-4 w-4 rounded border-border text-brand-ink focus:ring-brand-ink"
                />
                <Label htmlFor="event-multi-day" className="cursor-pointer text-sm text-foreground">
                  Többnapos esemény
                </Label>
              </div>
            </div>

            {/* Telefonon egymás alatt: a két nap után jön a találkozó, gépen az utolsó nap a kezdő mellé kerül. */}
            {!newEventForm.oneDay ? (
              <div className="space-y-1.5">
                <Label htmlFor="event-end-date">Utolsó nap</Label>
                <DatePicker
                  id="event-end-date"
                  value={newEventForm.endDate}
                  onChange={(value) => {
                    setNewEventForm((prev) => ({ ...prev, endDate: value }))
                    clearEventError("endDate")
                  }}
                  initialMonth={newEventForm.startDate || undefined}
                  min={newEventForm.startDate || getTodayKey()}
                  aria-invalid={!!eventErrors.endDate}
                />
                {eventErrors.endDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.endDate}</p> : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="event-meeting-time">
                Találkozó <span className="font-normal text-muted-foreground">(nem kötelező)</span>
              </Label>
              <Input
                id="event-meeting-time"
                type="time"
                step={300}
                value={newEventForm.meetingTime}
                onChange={(event) => setNewEventForm((prev) => ({ ...prev, meetingTime: event.target.value }))}
                className="h-11"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="event-location">Helyszín</Label>
              <PlaceInput
                id="event-location"
                value={newEventForm.location}
                onValueChange={(location) => {
                  setNewEventForm((prev) => ({ ...prev, location }))
                  clearEventError("location")
                }}
                placeholder="Pl. Balatonfüred, Déli kikötő"
                invalid={!!eventErrors.location}
              />
              {eventErrors.location ? <p className="text-sm text-destructive" role="alert">{eventErrors.location}</p> : null}
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="event-notes">Megjegyzés</Label>
              <textarea
                id="event-notes"
                value={newEventForm.notes}
                onChange={(event) => setNewEventForm((prev) => ({ ...prev, notes: event.target.value }))}
                placeholder="Pl. Mellényt és száraz ruhát hozzatok."
                rows={4}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-ink"
              />
            </div>
            {activeCrewCount > 0 ? (
              <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm leading-relaxed text-foreground/85 md:col-span-2">
                {isSoon(newEventForm.startDate)
                  ? "Az esemény 3 napon belül lesz, ezért a csapatod mentés után azonnal levelet kap, és onnan válaszolhat."
                  : `A csapatod a ${nextDigestLabel()} levélben értesül az eseményről, és onnan válaszolhat.`}
              </p>
            ) : null}
          </div>
          )}
          </div>

          {!isRaceCalendarOpen ? (
            <div className="shrink-0 border-t border-border px-5 py-3 sm:px-6 sm:py-4">
              {eventErrors.submit ? <p className="mb-3 text-sm text-destructive" role="alert">{eventErrors.submit}</p> : null}
              <div className="flex items-center justify-end gap-3">
                <Button type="button" variant="outline" disabled={eventSaveMode !== null} onClick={() => setIsNewEventModalOpen(false)}>
                  Mégse
                </Button>
                <Button type="submit" disabled={eventSaveMode !== null} className="bg-brand! font-semibold text-white! hover:bg-brand/90!">
                  {eventSaveMode === "create" ? "Mentés..." : "Esemény mentése"}
                </Button>
              </div>
            </div>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  )
}
