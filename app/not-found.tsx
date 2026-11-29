import Link from "next/link"
import { Compass } from "lucide-react"
import { SiteFooter } from "@/components/site-footer"

export const metadata = {
  title: "Az oldal nem található | Matrózkereső",
}

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 px-4 py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">404</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Ezt az oldalt nem találjuk</h1>
          <p className="mt-2 text-muted-foreground">
            Lehet, hogy elírták a címet, vagy az oldal már nem létezik. Egy lejárt meghívó vagy egy törölt hirdetés linkje is ide vezethet.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
          >
            Vissza a kezdőlapra
          </Link>
          <Link
            href="/bongeszes"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
          >
            Szabad helyek
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
