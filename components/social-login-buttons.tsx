"use client"

import { useState } from "react"
import { Roboto } from "next/font/google"
import type { PendingApplication } from "@/components/listing/application"
import { saveSocialLoginContext, SOCIAL_PROVIDERS, type SocialProvider } from "@/lib/social-login"
import { supabase } from "@/lib/supabase"

// A Google arculati előírása szerint a gomb felirata Roboto Medium; a színeket és a logót is ők adják meg.
const roboto = Roboto({ weight: "500", subsets: ["latin", "latin-ext"], display: "swap" })

export function GoogleLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export function FacebookLogo({ className = "h-[22px] w-[22px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.026 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.49 0-1.955.93-1.955 1.886v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
    </svg>
  )
}

// A visszatérés helye: a mostani oldal, a megnyitott belépő ablak nélkül.
export function currentPathForReturn() {
  const url = new URL(window.location.href)
  url.searchParams.delete("auth")
  return `${url.pathname}${url.search}`
}

// Elindítja a belépést: a böngésző a Google-re vagy a Facebookra megy, és az /auth/callback oldalra jön vissza.
export async function startSocialLogin(
  provider: SocialProvider,
  {
    next,
    application = null,
    skipper = false,
    askEmailAgain = false,
  }: { next: string; application?: PendingApplication | null; skipper?: boolean; askEmailAgain?: boolean },
) {
  saveSocialLoginContext({ provider, application, skipper })
  const redirectTo = new URL("/auth/callback", window.location.origin)
  redirectTo.searchParams.set("next", next)
  // Egy gépen gyakran több Google-fiók is be van jelentkezve: mindig kérdezzük meg, melyikkel. A Facebook a
  // korábban megtagadott e-mail-cím megosztását csak külön kérésre kérdezi meg újra.
  const queryParams: Record<string, string> | undefined =
    provider === "google" ? { prompt: "select_account" } : askEmailAgain ? { auth_type: "rerequest" } : undefined
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: redirectTo.toString(), ...(queryParams ? { queryParams } : {}) },
  })
  return error
}

const buttonBase =
  "flex h-12 w-full items-center justify-center gap-3 rounded-lg px-4 text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"

export function SocialLoginButton({ provider, disabled, onClick }: { provider: SocialProvider; disabled?: boolean; onClick: () => void }) {
  if (provider === "google") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`${buttonBase} ${roboto.className} border border-[#747775] bg-white font-medium text-[#1f1f1f] hover:bg-[#f2f2f2] dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3] dark:hover:bg-[#202124]`}
      >
        <GoogleLogo />
        Folytatás Google-fiókkal
      </button>
    )
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${buttonBase} bg-[#0866ff] font-semibold text-white hover:bg-[#0759d6]`}>
      <FacebookLogo />
      Folytatás Facebookkal
    </button>
  )
}

// A belépő és a regisztráló ablak teteje: a gombok, alattuk választóvonal az e-mail-címes űrlap előtt.
// next: hová jöjjön vissza; ha nincs megadva, a mostani oldalra.
export function SocialLoginButtons({
  next,
  application = null,
  skipper = false,
}: {
  next?: string
  application?: PendingApplication | null
  skipper?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (SOCIAL_PROVIDERS.length === 0) return null

  async function start(provider: SocialProvider) {
    setBusy(true)
    setError(null)
    const failure = await startSocialLogin(provider, { next: next ?? currentPathForReturn(), application, skipper })
    if (failure) {
      console.error("Közösségi belépés indítási hiba:", failure)
      setError("A belépést most nem sikerült elindítani. Próbáld újra, vagy lépj be e-mail-címmel.")
      setBusy(false)
    }
  }

  // A telefonos alkalmazásban egyelőre nem látszik: a Google a beágyazott böngészőben tiltja a belépést, a natív
  // belépés a mobilapp 2. lépése (elesites.md 4.8).
  return (
    <div data-hide-in-app className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        {SOCIAL_PROVIDERS.map((provider) => (
          <SocialLoginButton key={provider} provider={provider} disabled={busy} onClick={() => void start(provider)} />
        ))}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        vagy e-mail-címmel
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>
    </div>
  )
}
