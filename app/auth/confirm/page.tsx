"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, Mail } from "lucide-react"
import { EmailChangeConfirm } from "@/components/email-change-confirm"
import { confirmationNextPath, ensureProfile } from "@/lib/profile"
import { supabase } from "@/lib/supabase"

type Failure = { title: string; text: string }

const LINK_FAILED: Failure = {
  title: "Itt nem tudtunk automatikusan beléptetni",
  text: "Ha most nyitottad meg először a levélben kapott linket, az e-mail-címed meg van erősítve: jelentkezz be a jelszavaddal. Ha a link lejárt, belépéskor kérhetsz újat.",
}

const PROFILE_FAILED: Failure = {
  title: "Az e-mail-címed meg van erősítve",
  text: "A profilodat viszont most nem sikerült elmenteni. Jelentkezz be, és újra megpróbáljuk.",
}

// A megerősítő levél linkje ide érkezik. A levélben lévő token_hash bármelyik eszközön működik; a Supabase
// alapértelmezett linkje csak abban a böngészőben léptet be, ahol a regisztráció történt.
export default function ConfirmEmailPage() {
  const router = useRouter()
  const [failure, setFailure] = useState<Failure | null>(null)
  // Az e-mail-cím módosításának linkje; a regisztráció megerősítésétől eltérő a teendő.
  const [emailChange, setEmailChange] = useState<{ tokenHash: string | null } | null>(null)

  useEffect(() => {
    let active = true

    async function finishConfirmation(): Promise<Failure | null> {
      const params = new URLSearchParams(window.location.search)
      const tokenHash = params.get("token_hash")
      if (params.get("type") === "email_change") {
        setEmailChange({ tokenHash })
        return null
      }
      if (tokenHash) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" })
        // Ismételt megnyitáskor a token már nem érvényes, de a bejelentkezés megmaradhatott.
        if (error) console.error("E-mail-megerősítési hiba:", error)
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user?.email_confirmed_at) return LINK_FAILED
      if (!(await ensureProfile(user))) return PROFILE_FAILED

      const next = confirmationNextPath(params, window.location.origin)
      // Aki egy csapat meghívó linkjéről érkezett, hamarosan a csapattól kap levelet; neki nem kell külön üdvözlés.
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.access_token && !next.startsWith("/csatlakozas/")) {
        void fetch("/api/auth/welcome", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } })
      }
      if (active) router.replace(next)
      return null
    }

    finishConfirmation()
      .catch((error: unknown) => {
        console.error("E-mail-megerősítési hiba:", error)
        return LINK_FAILED
      })
      .then((result) => {
        if (active) setFailure(result)
      })

    return () => {
      active = false
    }
  }, [router])

  if (emailChange) return <EmailChangeConfirm tokenHash={emailChange.tokenHash} />

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        {failure ? (
          <>
            <Mail className="h-9 w-9 text-brand-ink" aria-hidden="true" />
            <h1 className="text-xl font-bold">{failure.title}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground" role="alert">{failure.text}</p>
            <Link
              href="/?auth=login"
              className="mt-2 inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand/90"
            >
              Bejelentkezés
            </Link>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-9 w-9 text-accent" aria-hidden="true" />
            <h1 className="text-xl font-bold">E-mail-cím megerősítése</h1>
            <p className="text-sm text-muted-foreground" role="status">Egy pillanat, mindjárt kész...</p>
          </>
        )}
      </div>
    </main>
  )
}
