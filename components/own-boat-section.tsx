"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Sailboat } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { NEW_BOAT_HREF } from "@/components/crew/own-boat-card"

type OwnBoat = { name: string; type: string | null }

// Profilom: hajó nélkül a hajófelvétel (ezzel kapitány is lesz), hajóval a hajó és a kapitányi pult.
// A szerep a hajót követi (role-follows-boat-migration.sql), ezért nincs külön szerepkapcsoló.
export function OwnBoatSection({ userId }: { userId: string }) {
  const [state, setState] = useState<{ userId: string; boat: OwnBoat | null } | null>(null)

  useEffect(() => {
    let active = true
    supabase
      .from("boats")
      .select("name, type")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(1)
      .then(({ data, error }) => {
        if (!active) return
        // Hiba esetén nem mutatunk semmit: a profil többi része ettől még működik.
        if (error) {
          console.error("Hajó lekérdezési hiba a profilban:", error)
          return
        }
        const row = data?.[0]
        setState({ userId, boat: row ? { name: (row.name as string) || "Névtelen hajó", type: (row.type as string | null) ?? null } : null })
      })
    return () => {
      active = false
    }
  }, [userId])

  if (state?.userId !== userId) return null
  const boat = state.boat

  if (boat) {
    return (
      <section aria-labelledby="own-boat-title" className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <h2 id="own-boat-title" className="text-lg font-semibold text-foreground">Hajóm</h2>
        <div className="mt-4 flex items-center gap-3.5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
            <Sailboat className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-foreground [overflow-wrap:anywhere]">{boat.name}</p>
            <p className="text-sm text-muted-foreground">{[boat.type, "kapitány vagy"].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <Link
          href="/kapitany-dashboard"
          className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-brand-ink sm:w-auto"
        >
          Hajóm kezelése
        </Link>
      </section>
    )
  }

  return (
    <section aria-labelledby="own-boat-title" className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="flex items-start gap-3.5 sm:gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink sm:h-12 sm:w-12">
          <Sailboat className="h-[22px] w-[22px]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="own-boat-title" className="text-lg font-semibold text-foreground">Kapitány is vagy?</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Ha van saját hajód, vedd fel: kapitányként szabad helyet hirdethetsz, és csapatot szervezhetsz.
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 text-sm text-foreground">
            <li className="flex gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-ink" aria-hidden="true" />A matrózprofilod és a tapasztalati szinted megmarad.
            </li>
            <li className="flex gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-ink" aria-hidden="true" />Más hajókra ugyanúgy jelentkezhetsz.
            </li>
          </ul>
        </div>
      </div>
      <Link
        href={NEW_BOAT_HREF}
        className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand/90 focus-visible:outline-2 focus-visible:outline-brand-ink sm:ml-[60px] sm:w-auto"
      >
        Hajó felvétele
      </Link>
    </section>
  )
}
