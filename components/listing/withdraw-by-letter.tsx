"use client"

import { useState } from "react"
import Link from "next/link"
import { Check } from "lucide-react"
import { primaryButton, secondaryButton } from "@/components/crew/crew-ui"
import { ListingFacts, OtherListings } from "@/components/listing/listing-parts"
import type { ListingSummary, PublicListing } from "@/lib/listing-data"

type Application = { status: "pending" | "accepted" | "rejected"; listing: PublicListing | null }

// A levélből nyíló oldal: a jelentkező visszavonja a jelentkezését, vagy lemondja a helyét. Külön gomb kell hozzá, mert
// a levélszűrők megnyitják a linkeket.
export function WithdrawByLetter({ token, validLink, application, others }: { token: string; validLink: boolean; application: Application | null; others: ListingSummary[] }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle")
  const [captainNotified, setCaptainNotified] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const accepted = application?.status === "accepted"

  async function withdraw() {
    setState("busy")
    setError(null)
    try {
      const response = await fetch("/api/applications/withdraw", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; captainNotified?: boolean; error?: string }
      if (!response.ok || !result.ok) throw new Error(result.error || "Most nem sikerült visszavonni. Próbáld újra.")
      setCaptainNotified(result.captainNotified === true)
      setState("done")
      window.scrollTo({ top: 0 })
    } catch (withdrawError) {
      setError(withdrawError instanceof Error ? withdrawError.message : "Most nem sikerült visszavonni. Próbáld újra.")
      setState("idle")
    }
  }

  const listing = application?.listing ?? null
  if (state !== "done" && application && application.status !== "rejected") {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Így nem tudsz menni?</h1>
          <p className="text-base text-foreground/80">
            {accepted ? "Ha lemondod, a kapitánynak levélben szólunk, hogy időben kereshessen mást." : "Ha visszavonod a jelentkezésedet, a kapitány nem számol veled."}
          </p>
        </div>
        {listing ? (
          <section aria-label={listing.title} className="rounded-2xl border border-border bg-card px-4 py-1">
            <div className="border-b border-border/70 py-3">
              <h2 className="break-words text-lg font-bold">{listing.title}</h2>
              <p className="text-sm text-muted-foreground">{listing.boat.name}</p>
            </div>
            <ListingFacts listing={{ ...listing, crewNeeded: null }} />
          </section>
        ) : null}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-col gap-2">
          <button type="button" disabled={state === "busy"} onClick={() => void withdraw()} className={`${primaryButton} h-13! text-base!`}>
            {state === "busy" ? "Küldés..." : accepted ? "Lemondom a helyemet" : "Visszavonom a jelentkezést"}
          </button>
          <Link href={listing?.path ?? "/"} className={`${secondaryButton} h-12! text-base! text-brand-ink!`}>Mégis jó így</Link>
        </div>
      </div>
    )
  }

  const title = state === "done" ? (accepted ? "Lemondtad a részvételt" : "Visszavontad a jelentkezésedet") : !validLink ? "Ez a link hiányos" : application ? "Erről már döntött a kapitány" : "Ezt a jelentkezést már visszavontad"
  const text = state === "done"
    ? captainNotified ? "A kapitánynak levélben szóltunk." : "Nincs más teendőd."
    : !validLink ? "Nyisd meg újra a levélből." : application ? "Most nem jött össze, ezért nincs mit visszavonni." : "Nincs más teendőd."

  return (
    <div className="flex flex-col gap-6">
      <div role="status" className="flex flex-col items-center gap-2.5 text-center">
        {state === "done" ? (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success-ink"><Check className="h-7 w-7" aria-hidden="true" /></span>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-base text-foreground/80">{text}</p>
      </div>
      <OtherListings title="Ők most is keresnek legénységet" listings={others} />
      <Link href="/bongeszes" className={`${primaryButton} h-13! text-base!`}>Összes szabad hely</Link>
    </div>
  )
}
