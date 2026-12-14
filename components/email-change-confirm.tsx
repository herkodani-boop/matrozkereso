"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { CheckCircle2, Mail } from "lucide-react"
import { confirmEmailChange, type EmailChangeResult } from "@/lib/email-change"
import { supabase } from "@/lib/supabase"

function copy(result: EmailChangeResult) {
  if (result.state === "done") {
    return {
      title: "Az e-mail-címed módosult",
      text: `Mostantól ide küldjük a leveleket, és jelszavas belépésnél is ezt add meg: ${result.email}`,
    }
  }
  if (result.state === "half") {
    return {
      title: "Még egy megerősítés van hátra",
      text: "Ezt a linket elfogadtuk. Nyisd meg a másik címedre küldött levelet is, és kattints az abban lévő gombra. Addig a régi címed marad érvényben.",
    }
  }
  return {
    title: "Ez a link már nem érvényes",
    text:
      "Lehet, hogy már felhasználtad, vagy lejárt (egy óráig él). " +
      (result.email ? `A fiókod mostani címe: ${result.email}. ` : "") +
      "Új levelet a Profilom oldalon kérhetsz.",
  }
}

// Az „E-mail-cím módosítása” levelek linkje ide érkezik (app/auth/confirm).
export function EmailChangeConfirm({ tokenHash }: { tokenHash: string | null }) {
  const [result, setResult] = useState<EmailChangeResult | null>(null)
  // A token egyszer váltható be, ezért újrafuttatott effektnél sem küldjük el kétszer.
  const request = useRef<Promise<EmailChangeResult> | null>(null)

  useEffect(() => {
    let active = true
    request.current ??= confirmEmailChange(supabase, tokenHash)
    request.current
      .catch((error: unknown): EmailChangeResult => {
        console.error("E-mail-cím módosításának hibája:", error)
        return { state: "invalid", email: null }
      })
      .then((value) => {
        if (active) setResult(value)
      })
    return () => {
      active = false
    }
  }, [tokenHash])

  const signedOut = result?.state === "invalid" && !result.email
  const Icon = result && result.state !== "done" ? Mail : CheckCircle2

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <Icon className={`h-9 w-9 ${Icon === Mail ? "text-brand-ink" : "text-accent"}`} aria-hidden="true" />
        {result ? (
          <>
            <h1 className="text-xl font-bold">{copy(result).title}</h1>
            <p className="break-words text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]" role="status">
              {copy(result).text}
            </p>
            {result.state !== "half" ? (
              <Link
                href={signedOut ? "/?auth=login" : "/profil"}
                className="mt-2 inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand/90"
              >
                {signedOut ? "Bejelentkezés" : "Tovább a Profilomra"}
              </Link>
            ) : null}
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold">E-mail-cím módosítása</h1>
            <p className="text-sm text-muted-foreground" role="status">Egy pillanat, mindjárt kész...</p>
          </>
        )}
      </div>
    </main>
  )
}
