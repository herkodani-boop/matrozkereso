import { Suspense } from "react"
import type { Metadata } from "next"
import { MailAnswer } from "@/components/mail-answer"
import { SiteFooter } from "@/components/site-footer"

// Az oldal címe maga a személyes link, ezért külső oldalnak (pl. a térképnek) sem adjuk át hivatkozóként.
export const metadata: Metadata = { title: "Válasz | Matrózkereső", robots: { index: false, follow: false }, referrer: "no-referrer" }

// A levél „Megyek / Nem megyek” gombja nyitja meg (?v=megyek vagy ?v=nem).
export default async function ValaszPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col bg-secondary/60">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-7">
        <Suspense fallback={null}>
          <MailAnswer token={token} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
