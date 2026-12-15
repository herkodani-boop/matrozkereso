"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PlaceInput } from "@/components/place-input"
import { DatePicker } from "@/components/ui/date-picker"
import { Label } from "@/components/ui/label"
import { nextDigestLabel } from "@/lib/event-format"
import { isSoon } from "@/components/skipper-dashboard/format-utils"
import { EventTypeSelector } from "@/components/skipper-dashboard/event-type-selector"
import { EMPTY_EVENT_FORM, type EventActions } from "@/components/skipper-dashboard/use-event-actions"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"

export function EditEventDialog({
  data,
  eventActions,
}: {
  data: DashboardData
  eventActions: EventActions
}) {
  const { events, activeCrewCount } = data
  const {
    isEditEventModalOpen,
    setIsEditEventModalOpen,
    eventSaveMode,
    deletingEventId,
    editingEventId,
    setEditingEventId,
    editEventForm,
    setEditEventForm,
    setConfirmEventDeleteId,
    eventErrors,
    setEventErrors,
    openListingOf,
    clearEventError,
    handleUpdateEvent,
  } = eventActions

  return (
    <Dialog open={isEditEventModalOpen} onOpenChange={(open) => {
      setIsEditEventModalOpen(open)
      if (!open) {
        setEventErrors({})
        setEditingEventId(null)
        setEditEventForm(EMPTY_EVENT_FORM)
      }
    }}>
      <DialogContent className="max-w-2xl rounded-2xl p-0">
        <form noValidate onSubmit={handleUpdateEvent} className="flex flex-col gap-0">
          <div className="border-b border-border px-6 py-5">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
                Esemény szerkesztése
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                Módosítsd az esemény adatait és a részleteket.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="grid grid-cols-1 gap-5 px-5 py-5 sm:px-6 sm:py-6 md:grid-cols-2">
            <div className="space-y-1.5 md:col-span-2">
              <Label id="edit-event-type-label">Esemény típusa</Label>
              <EventTypeSelector
                labelId="edit-event-type-label"
                value={editEventForm.type}
                onChange={(type) => setEditEventForm((prev) => ({ ...prev, type }))}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="edit-event-title">Esemény megnevezése</Label>
              <Input
                id="edit-event-title"
                value={editEventForm.title}
                onChange={(event) => {
                  setEditEventForm((prev) => ({ ...prev, title: event.target.value }))
                  clearEventError("title")
                }}
                className="h-11"
                aria-invalid={!!eventErrors.title}
              />
              {eventErrors.title ? <p className="text-sm text-destructive" role="alert">{eventErrors.title}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-event-start-date">Kezdő nap</Label>
              <DatePicker
                id="edit-event-start-date"
                value={editEventForm.startDate}
                onChange={(value) => {
                  setEditEventForm((prev) => ({ ...prev, startDate: value }))
                  clearEventError("startDate")
                }}
                aria-invalid={!!eventErrors.startDate}
              />
              {eventErrors.startDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.startDate}</p> : null}
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="edit-event-multi-day"
                  type="checkbox"
                  checked={!editEventForm.oneDay}
                  onChange={(event) => {
                    setEditEventForm((prev) => ({
                      ...prev,
                      oneDay: !event.target.checked,
                      endDate: event.target.checked ? prev.endDate : "",
                    }))
                    clearEventError("endDate")
                  }}
                  className="h-4 w-4 rounded border-border text-brand-ink focus:ring-brand-ink"
                />
                <Label htmlFor="edit-event-multi-day" className="cursor-pointer text-sm text-foreground">
                  Többnapos esemény
                </Label>
              </div>
            </div>

            {!editEventForm.oneDay ? (
              <div className="space-y-1.5">
                <Label htmlFor="edit-event-end-date">Utolsó nap</Label>
                <DatePicker
                  id="edit-event-end-date"
                  value={editEventForm.endDate}
                  onChange={(value) => {
                    setEditEventForm((prev) => ({ ...prev, endDate: value }))
                    clearEventError("endDate")
                  }}
                  initialMonth={editEventForm.startDate || undefined}
                  min={editEventForm.startDate || undefined}
                  aria-invalid={!!eventErrors.endDate}
                />
                {eventErrors.endDate ? <p className="text-sm text-destructive" role="alert">{eventErrors.endDate}</p> : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="edit-event-meeting-time">
                Találkozó <span className="font-normal text-muted-foreground">(nem kötelező)</span>
              </Label>
              <Input
                id="edit-event-meeting-time"
                type="time"
                step={300}
                value={editEventForm.meetingTime}
                onChange={(event) => setEditEventForm((prev) => ({ ...prev, meetingTime: event.target.value }))}
                className="h-11"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="edit-event-location">Helyszín</Label>
              <PlaceInput
                id="edit-event-location"
                value={editEventForm.location}
                onValueChange={(location) => {
                  setEditEventForm((prev) => ({ ...prev, location }))
                  clearEventError("location")
                }}
                invalid={!!eventErrors.location}
              />
              {eventErrors.location ? <p className="text-sm text-destructive" role="alert">{eventErrors.location}</p> : null}
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="edit-event-notes">Megjegyzés</Label>
              <textarea
                id="edit-event-notes"
                value={editEventForm.notes}
                onChange={(event) => setEditEventForm((prev) => ({ ...prev, notes: event.target.value }))}
                rows={6}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-brand-ink"
              />
            </div>
            {activeCrewCount > 0 ? (
              <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm leading-relaxed text-foreground/85 md:col-span-2">
                Ha a nap, a találkozó vagy a helyszín változik, a csapatod{" "}
                {isSoon(editEventForm.startDate) || isSoon(events.find((item) => item.id === editingEventId)?.startDate ?? "")
                  ? "azonnal levelet kap, mert az esemény 3 napon belül van."
                  : `a ${nextDigestLabel()} levélben értesül róla.`}
              </p>
            ) : null}
            {openListingOf(editingEventId) ? (
              <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm leading-relaxed text-foreground/85 md:col-span-2">
                A hozzá tartozó hirdetésed is átíródik. Ha más lesz a nap vagy a helyszín, a jelentkezők levelet kapnak.
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-4">
            <Button
              type="button"
              variant="destructive"
              disabled={eventSaveMode !== null || deletingEventId !== null}
              onClick={() => editingEventId && setConfirmEventDeleteId(editingEventId)}
              className="h-9"
            >
              Esemény törlése
            </Button>

            <div className="flex items-center gap-3">
              <Button type="button" variant="outline" disabled={eventSaveMode !== null} onClick={() => setIsEditEventModalOpen(false)}>
                Mégse
              </Button>
              <Button type="submit" disabled={eventSaveMode !== null} className="bg-brand! font-semibold text-white! hover:bg-brand/90!">
                {eventSaveMode === "edit" ? "Mentés..." : "Mentés"}
              </Button>
            </div>
          </div>
          {eventErrors.submit ? <p className="px-6 pb-4 text-sm text-destructive" role="alert">{eventErrors.submit}</p> : null}
        </form>
      </DialogContent>
    </Dialog>
  )
}
