"use client"

import { useEffect } from "react"
import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { reportBrowserError } from "@/lib/report-browser-error"

// Váratlan hiba egy oldalon: a fejléc megmarad, és innen újra lehet próbálni.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Oldal:", error)
    reportBrowserError(`Oldal: ${error.message}`, error.stack)
  }, [error])

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center gap-5 px-4 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-orange/15 text-foreground">
        <AlertTriangle className="h-7 w-7" aria-hidden="true" />
      </span>
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Valami elromlott</h1>
        <p className="mt-2 text-muted-foreground">
          Az oldalt most nem sikerült betölteni. Próbáld újra; ha a hiba megmarad, írj nekünk a matrozkereso@gmail.com címre.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
        >
          Újrapróbálom
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
        >
          Kezdőlap
        </Link>
      </div>
    </main>
  )
}
