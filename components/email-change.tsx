"use client"

import { useEffect, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { emailChangeErrorMessage, newEmailError } from "@/lib/email-change"
import { isSocialProvider, providerWithArticle } from "@/lib/social-login"
import { supabase } from "@/lib/supabase"

// A Profilom „E-mail-cím módosítása” része.
export function EmailChange({ user }: { user: User }) {
  const [account, setAccount] = useState(user)
  const [value, setValue] = useState("")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // A függő módosítás (new_email) a szerveren van. A linket másik eszközön is megnyithatták, ezért
  // visszatéréskor újra megkérdezzük.
  useEffect(() => {
    let active = true
    function reload() {
      if (document.visibilityState !== "visible") return
      void supabase.auth.getUser().then(({ data }) => {
        if (!active || !data.user) return
        setAccount(data.user)
        if (data.user.email !== user.email) void supabase.auth.refreshSession()
      })
    }
    reload()
    document.addEventListener("visibilitychange", reload)
    return () => {
      active = false
      document.removeEventListener("visibilitychange", reload)
    }
  }, [user.email])

  const current = account.email ?? ""
  const pending = account.new_email || null
  const provider = account.app_metadata?.provider
  const social = isSocialProvider(provider) ? provider : null

  async function send(address: string) {
    setSending(true)
    setError(null)
    setNotice(null)
    try {
      const { data, error: updateError } = await supabase.auth.updateUser(
        { email: address },
        { emailRedirectTo: `${window.location.origin}/auth/confirm?type=email_change` },
      )
      if (updateError) {
        console.error("E-mail-cím módosításának hibája:", updateError)
        setError(emailChangeErrorMessage(updateError))
        return
      }
      setAccount(data.user)
      setValue("")
      setNotice("Elküldtük a két levelet.")
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const problem = newEmailError(current, value)
    if (problem) {
      setError(problem)
      return
    }
    void send(value.trim().toLowerCase())
  }

  return (
    <section id="email-cim" className="mt-6 scroll-mt-20 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <header className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">E-mail-cím módosítása</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Mostani cím: <span className="font-medium text-foreground [overflow-wrap:anywhere]">{current}</span>
        </p>
      </header>

      {pending ? (
        <div className="mb-4 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100">
          <p className="font-semibold">
            Megerősítésre vár: <span className="[overflow-wrap:anywhere]">{pending}</span>
          </p>
          <p>
            Levelet küldtünk a mostani és az új címedre is. Mindkettőben kattints a gombra (a link egy óráig él). Addig a
            mostani címed marad érvényben.
          </p>
          <button
            type="button"
            disabled={sending}
            onClick={() => void send(pending)}
            className="min-h-11 self-start font-semibold underline underline-offset-4 disabled:opacity-60"
          >
            Levelek újraküldése
          </button>
        </div>
      ) : null}

      {notice ? (
        <p className="mb-4 text-sm font-medium text-emerald-700 dark:text-emerald-300" role="status">
          {notice}
        </p>
      ) : null}

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="profile-new-email">Új e-mail-cím</Label>
          <Input
            id="profile-new-email"
            type="email"
            autoComplete="email"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
            className="h-11"
            aria-invalid={!!error}
          />
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <p className="text-sm text-muted-foreground">
          Megerősítő levelet küldünk a mostani és az új címre is. A cím akkor változik meg, ha mindkét levélben a gombra
          kattintottál.
          {social ? ` ${providerWithArticle(social, true)}-belépés ezután is ugyanazzal ${providerWithArticle(social)}-fiókkal működik.` : ""}
        </p>

        <Button
          type="submit"
          disabled={sending || !value.trim()}
          className="h-11 w-full bg-accent! text-accent-foreground! hover:bg-accent/90! sm:w-fit"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          {sending ? "Küldés..." : "Megerősítő levelek küldése"}
        </Button>
      </form>
    </section>
  )
}
