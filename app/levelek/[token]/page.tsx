import { Suspense } from "react"
import type { Metadata } from "next"
import { MailPreferences } from "@/components/mail-preferences"
import { AlertSettings } from "@/components/listing-alerts/alert-settings"
import { SiteFooter } from "@/components/site-footer"

export const metadata: Metadata = { title: "Levelek | Matrózkereső", robots: { index: false, follow: false }, referrer: "no-referrer" }

// A levelek alján lévő „Levelek beállítása” és „Leiratkozás” link nyitja meg, belépés nélkül.
export default async function LevelekPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col bg-secondary/60">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 py-7">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Levelek</h1>
          <p className="mt-1 text-muted-foreground">Miről írjunk neked a csapataidból?</p>
        </div>
        <Suspense fallback={null}>
          <MailPreferences token={token} />
        </Suspense>
        <Suspense fallback={null}>
          <AlertSettings token={token} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
