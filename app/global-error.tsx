"use client"

import { useEffect } from "react"
import { reportBrowserError } from "@/lib/report-browser-error"
import "./globals.css"

// Ha maga az alap elrendezés hibázik (fejléc, bejelentkezés), ez az oldal váltja ki az egészet.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Alkalmazás:", error)
    reportBrowserError(`Alkalmazás: ${error.message}`, error.stack)
  }, [error])

  return (
    <html lang="hu">
      <body className="bg-background font-sans text-foreground antialiased">
        <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center gap-5 px-4 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Valami elromlott</h1>
          <p className="text-muted-foreground">
            A Matrózkeresőt most nem sikerült betölteni. Próbáld újra egy kicsit később; ha a hiba megmarad, írj nekünk a matrozkereso@gmail.com címre.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
          >
            Újrapróbálom
          </button>
        </main>
      </body>
    </html>
  )
}
