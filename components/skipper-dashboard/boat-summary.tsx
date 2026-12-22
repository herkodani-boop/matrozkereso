"use client"

import Image from "next/image"
import { ShipWheel, MapPin, Users, PencilLine, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PRIMARY_BOAT } from "@/components/skipper-dashboard/types"
import { resolveCrewTypeLabel } from "@/components/skipper-dashboard/format-utils"
import type { DashboardData } from "@/components/skipper-dashboard/use-dashboard-data"
import type { Modals } from "@/components/skipper-dashboard/use-modals"
import { BoatPlaceholder } from "@/components/boat-placeholder"

export function BoatSummary({
  data,
  modals,
}: {
  data: DashboardData
  modals: Modals
}) {
  const { boat } = data
  const { setIsBoatModalOpen, setBoatModalMode, setIsDeleteBoatOpen } = modals

  return (
    <section className="mb-6" aria-label="Hajó kezelése">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="relative aspect-[3/1] min-h-44 w-full overflow-hidden bg-brand-soft">
          {boat?.image_url ? (
            <Image
              src={boat.image_url}
              alt={`${(boat?.name ?? PRIMARY_BOAT.name)} vitorlás`}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 896px"
            />
          ) : <BoatPlaceholder />}
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-3 p-5">
            <h3 className="text-2xl font-bold text-white drop-shadow">{boat?.name ?? PRIMARY_BOAT.name}</h3>
            <Badge className="border-0 bg-white/90 text-brand hover:bg-white/90">Elsődleges hajó</Badge>
          </div>
          <button
            type="button"
            aria-label="Hajó adatainak szerkesztése"
            title="Hajó adatainak szerkesztése"
            onClick={() => {
              setBoatModalMode("edit")
              setIsBoatModalOpen(true)
            }}
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-brand shadow-sm transition-colors hover:bg-white"
          >
            <PencilLine className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 pt-4 pb-2 text-sm text-foreground sm:pb-4">
          <span className="flex items-center gap-1.5">
            <ShipWheel className="h-4 w-4 text-brand-ink" aria-hidden="true" />
            {boat?.type ?? PRIMARY_BOAT.type}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-brand-ink" aria-hidden="true" />
            {boat?.harbor ?? PRIMARY_BOAT.harbor}
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-brand-ink" aria-hidden="true" />
            Max {boat?.max_crew_size ?? "—"} fő
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            Csapat: {resolveCrewTypeLabel(boat?.team_type)}
          </span>
          <button
            type="button"
            onClick={() => setIsDeleteBoatOpen(true)}
            className="-my-1 inline-flex h-11 items-center gap-1.5 font-semibold text-destructive underline-offset-4 hover:underline max-sm:w-full sm:-my-3 sm:ml-auto"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hajó törlése
          </button>
        </div>
      </div>
    </section>
  )
}
