"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2 } from "lucide-react"
import { SocialLoginButton, startSocialLogin, useSocialProviders } from "@/components/social-login-buttons"
import { confirmationNextPath, ensureProfile } from "@/lib/profile"
import {
  needsProfileCompletion,
  providerWithArticle,
  socialLoginFailure,
  takeSocialLoginContext,
  type SocialLoginContext,
  type SocialLoginFailure,
  type SocialProvider,
} from "@/lib/social-login"
import { supabase } from "@/lib/supabase"

type Failed = { failure: SocialLoginFailure; context: SocialLoginContext | null; next: string }

// A Google- vagy Facebook-belépés ide tér vissza. A böngészős kliens a címben kapott kódot beváltja; utána a
// profil kiegészítésére visszük, ha még nincs kész, különben oda, ahonnan elindult.
export default function SocialLoginCallbackPage() {
  const router = useRouter()
  const [failed, setFailed] = useState<Failed | null>(null)

  useEffect(() => {
    let active = true

    async function finish(): Promise<Failed | null> {
      const query = new URLSearchParams(window.location.search)
      const hash = new URLSearchParams(window.location.hash.slice(1))
      const context = takeSocialLoginContext()
      const next = confirmationNextPath(query, window.location.origin)
      const failure = socialLoginFailure(query) ?? socialLoginFailure(hash)
      if (failure) return { failure, context, next }

      let { data: { session } } = await supabase.auth.getSession()
      const code = query.get("code")
      if (!session && code) {
        const exchanged = await supabase.auth.exchangeCodeForSession(code)
        if (exchanged.error) console.error("Közösségi belépés: a kód beváltása nem sikerült:", exchanged.error)
        session = exchanged.data.session
      }
      if (!session) return { failure: "other", context, next }

      const user = session.user
      if (await ensureProfile(user)) window.dispatchEvent(new Event("profile-updated"))
      // A belépés előtt megírt jelentkezést a hirdetés oldala küldi el (components/listing/application.ts).
      if (context?.application) {
        const { error } = await supabase.auth.updateUser({ data: { pending_application: { ...context.application, at: Date.now() } } })
        if (error) console.error("A megírt jelentkezés megőrzési hibája:", error)
      }
      if (!active) return null

      if (needsProfileCompletion(user)) {
        const target = new URLSearchParams({ next })
        if (context?.skipper) target.set("kapitany", "1")
        router.replace(`/profil-kiegeszitese?${target}`)
      } else {
        router.replace(next)
      }
      return null
    }

    finish()
      .catch((error: unknown): Failed => {
        console.error("Közösségi belépés hiba:", error)
        return { failure: "other", context: null, next: "/" }
      })
      .then((result) => {
        if (active && result) setFailed(result)
      })

    return () => {
      active = false
    }
  }, [router])

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      {failed ? (
        <FailureCard failed={failed} />
      ) : (
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <CheckCircle2 className="h-9 w-9 text-accent" aria-hidden="true" />
          <h1 className="text-xl font-bold">Belépés</h1>
          <p className="text-sm text-muted-foreground" role="status">
            Egy pillanat, mindjárt kész...
          </p>
        </div>
      )}
    </main>
  )
}

function FailureCard({ failed }: { failed: Failed }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const providers = useSocialProviders()
  const provider: SocialProvider = failed.context?.provider ?? "google"
  const { application = null, skipper = false } = failed.context ?? {}

  async function retry(target: SocialProvider, askEmailAgain = false) {
    setBusy(true)
    setError(null)
    const failure = await startSocialLogin(target, { next: failed.next, application, skipper, askEmailAgain })
    if (failure === "cancelled") {
      setBusy(false)
    } else if (failure) {
      console.error("Közösségi belépés indítási hiba:", failure)
      setError("A belépést most nem sikerült elindítani. Próbáld újra, vagy lépj be e-mail-címmel.")
      setBusy(false)
    }
  }

  const others = providers.filter((item) => item !== provider)
  const title =
    failed.failure === "cancelled"
      ? "Megszakítottad a belépést"
      : `Nem sikerült ${providerWithArticle(provider)}-belépés`

  return (
    <div className="flex w-full max-w-md flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-2.5">
        <h1 className="text-balance text-xl font-bold">{title}</h1>
        {failed.failure === "no-email" ? (
          <>
            <p className="text-[15px] leading-relaxed">
              {providerWithArticle(provider, true)} nem adta át az e-mail-címedet. Erre küldjük a meghívókat és az értesítéseket, ezért
              nélküle nem tudunk fiókot nyitni.
            </p>
            {provider === "facebook" ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Ez akkor fordul elő, ha a Facebook-fiókod telefonszámmal készült, vagy a belépéskor nem engedted az
                e-mail-cím megosztását. Ha nem engedted, próbáld újra, és hagyd bejelölve az e-mail-címet. Ha a
                Facebook-fiókodhoz nincs e-mail-cím, regisztrálj e-mail-címmel.
              </p>
            ) : null}
          </>
        ) : failed.failure === "cancelled" ? (
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            Semmi gond. Próbáld újra, vagy lépj be az e-mail-címeddel.
          </p>
        ) : (
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            Valami közbejött a belépésnél. Próbáld újra, vagy lépj be az e-mail-címeddel.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        {failed.failure === "no-email"
          ? others.map((item) => <SocialLoginButton key={item} provider={item} disabled={busy} onClick={() => void retry(item)} />)
          : providers.map((item) => <SocialLoginButton key={item} provider={item} disabled={busy} onClick={() => void retry(item)} />)}
        <Link
          href={failed.failure === "no-email" ? "/?auth=register" : "/?auth=login"}
          className="flex h-12 items-center justify-center rounded-lg bg-brand px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand/90"
        >
          {failed.failure === "no-email" ? "Regisztráció e-mail-címmel" : "Belépés e-mail-címmel"}
        </Link>
        {failed.failure === "no-email" && providers.includes(provider) ? (
          <button
            type="button"
            onClick={() => void retry(provider, true)}
            disabled={busy}
            className="min-h-11 self-center text-[15px] font-semibold text-brand-ink underline-offset-4 hover:underline disabled:opacity-60"
          >
            Újrapróbálom {provider === "facebook" ? "Facebookkal" : provider === "apple" ? "az Apple-lel" : "Google-lel"}
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
