import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { createClient } from "@supabase/supabase-js"
import { JoinTeam } from "@/components/join-team"
import { SiteFooter } from "@/components/site-footer"
import { hungarianArticle } from "@/lib/notifications"
import { readInviteCode } from "@/lib/invite-link"
import { loadJoinInvite } from "@/lib/team-join"

// A csapat meghívó linkje: aki megnyitja, látja, kinek a hajója, és kérheti a felvételét.

export const dynamic = "force-dynamic"

type Props = { params: Promise<{ kod: string }> }

// A cím és az oldal is ezt olvassa; egy kérésen belül csak egyszer kérdezzük le.
const loadInvite = cache(async (value: string) => {
  const code = readInviteCode(value)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!code || !supabaseUrl || !serviceRoleKey) return null
  const invite = await loadJoinInvite(createClient(supabaseUrl, serviceRoleKey), code)
  return invite ? { code, invite } : null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = await loadInvite((await params).kod).catch(() => null)
  const robots = { index: false, follow: false }
  if (!loaded) return { title: "Meghívó | Matrózkereső", robots }
  const { name, type, harbor } = loaded.invite.boat
  const title = `Csatlakozz ${hungarianArticle(name)} ${name} csapatához`
  const description = `${[type, harbor].filter(Boolean).join(" · ")}${type || harbor ? ". " : ""}Itt látod az eseményeket, és jelezheted, mikor jössz.`
  // A WhatsApp és a Messenger ezt mutatja, amikor a kapitány bemásolja a linket.
  return {
    title: `${title} | Matrózkereső`,
    description,
    robots,
    openGraph: { type: "website", locale: "hu_HU", siteName: "Matrózkereső", title, description, images: [{ url: "/og-image.jpg?v=3", width: 1200, height: 630, alt: "Vitorlás versenyhajók a Balatonon" }] },
    twitter: { card: "summary_large_image", title, description, images: ["/og-image.jpg?v=3"] },
  }
}

export default async function CsatlakozasPage({ params }: Props) {
  const loaded = await loadInvite((await params).kod)
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col bg-secondary/60">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-0 sm:px-4 sm:py-8">
        {loaded ? (
          <JoinTeam code={loaded.code} invite={loaded.invite} />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
            <h1 className="text-2xl font-bold tracking-tight">Ez a meghívó már nem él</h1>
            <p className="text-muted-foreground">A link lejárt, vagy a kapitány kikapcsolta. Kérj tőle újat, vagy nézz körül a szabad helyek között.</p>
            <Link href="/bongeszes" className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand/90">Szabad helyek</Link>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
