"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { authorizedFetch } from "@/components/crew/crew-data"
import { RequireAuth } from "@/components/require-auth"
import { FacebookLogo, GoogleLogo } from "@/components/social-login-buttons"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { confirmationNextPath } from "@/lib/profile"
import { LEVEL_LABELS, LEVELS, validateCompletion, type CompletionErrors, type Level } from "@/lib/profile-completion"
import { needsProfileCompletion } from "@/lib/social-login"
import { supabase } from "@/lib/supabase"

export default function CompleteProfilePage() {
  return (
    <Suspense fallback={null}>
      <RequireAuth>
        <CompleteProfile />
      </RequireAuth>
    </Suspense>
  )
}

function todayValue() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
}

function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?"
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

// A Google- vagy Facebook-belépés után ide jön az új felhasználó: ugyanazokat az adatokat kérjük be, mint az
// e-mail-címes regisztrációnál. Amíg nincs kész, a többi oldal ide vezet vissza (components/profile-completion-gate.tsx).
function CompleteProfile() {
  const router = useRouter()
  const { session, user: authUser } = useAuth()
  // A token frissítése után a session hordozza a friss adatokat (a kész profil jelölését is).
  const user = session?.user ?? authUser
  const metadata = user?.user_metadata ?? {}
  const provider = user?.app_metadata?.provider === "facebook" ? "facebook" : "google"
  const avatar = text(metadata.avatar_url) || text(metadata.picture)

  // A cím a router szerint: a kapu oldalon belül irányít ide, a böngésző címsora ekkor még a régi lehet.
  const searchParams = useSearchParams()
  const query = new URLSearchParams(searchParams.toString())
  const next = confirmationNextPath(query, typeof window === "undefined" ? "https://www.matrozkereso.com" : window.location.origin)
  const skipper = query.get("kapitany") === "1" || metadata.role === "skipper"

  const [fullName, setFullName] = useState(() => text(metadata.full_name) || text(metadata.name))
  const [phone, setPhone] = useState("")
  const [birthdate, setBirthdate] = useState("")
  const [level, setLevel] = useState<Level | null>(null)
  const [terms, setTerms] = useState(false)
  const [errors, setErrors] = useState<CompletionErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [leaving, setLeaving] = useState(false)

  // Aki már kiegészítette (például egy másik lapon), azt továbbvisszük.
  useEffect(() => {
    if (user && !needsProfileCompletion(user) && !saving) router.replace(next)
  }, [user, next, router, saving])

  function clear(field: keyof CompletionErrors) {
    setErrors((previous) => ({ ...previous, [field]: undefined }))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setFormError(null)
    const input = { fullName: fullName.trim(), phone: phone.trim(), birthdate, level, skipper, terms }
    const problems = validateCompletion(input)
    setErrors(problems)
    if (Object.keys(problems).length > 0) return

    setSaving(true)
    try {
      const response = await authorizedFetch("/api/profile/complete", { method: "POST", body: JSON.stringify({ ...input, next }) })
      const result = (await response.json().catch(() => null)) as { error?: string; errors?: CompletionErrors } | null
      if (!response.ok) {
        if (result?.errors) setErrors(result.errors)
        setFormError(result?.error ?? "A profilodat most nem sikerült elmenteni. Próbáld újra.")
        setSaving(false)
        return
      }
      // A kész profil jelölése a fiók tokenjébe kerül; utána a többi oldal sem küld ide vissza.
      await supabase.auth.refreshSession()
      window.dispatchEvent(new Event("profile-updated"))
      router.replace(next)
    } catch (error) {
      console.error("Profil kiegészítési hiba:", error)
      setFormError("A profilodat most nem sikerült elmenteni. Próbáld újra.")
      setSaving(false)
    }
  }

  async function handleSignOut() {
    setLeaving(true)
    await supabase.auth.signOut()
    router.replace("/")
  }

  const providerName = provider === "facebook" ? "Facebook" : "Google"

  return (
    <main className="flex-1 bg-secondary/60">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6 sm:py-10">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-balance text-[26px] font-bold leading-tight tracking-tight">Még pár adat, és kész</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            Ezek kellenek a regisztrációhoz, ugyanúgy, mint az e-mail-címes regisztrációnál.
          </p>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
          {avatar ? (
            // A szolgáltató képe; a mentéskor a saját tárolónkba másoljuk.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-full object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-lg font-bold text-brand-ink">
              {initials(fullName)}
            </span>
          )}
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{fullName || user?.email}</span>
            <span className="truncate text-sm text-muted-foreground">{user?.email}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
              {provider === "facebook" ? <FacebookLogo className="h-3.5 w-3.5 text-[#0866ff]" /> : <GoogleLogo className="h-3.5 w-3.5" />}
              {providerName}-fiókkal léptél be
            </span>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="complete-name">Teljes név</Label>
              <Input
                id="complete-name"
                autoComplete="name"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value)
                  clear("fullName")
                }}
                className="h-11 bg-card"
                aria-invalid={!!errors.fullName}
              />
              {errors.fullName ? (
                <p className="text-sm text-destructive" role="alert">{errors.fullName}</p>
              ) : (
                <p className="text-sm text-muted-foreground">A {providerName}-fiókodból jött, átírhatod.</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="complete-phone">Telefonszám</Label>
              <Input
                id="complete-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+36 30 123 4567"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value)
                  clear("phone")
                }}
                className="h-11 bg-card"
                aria-invalid={!!errors.phone}
              />
              {errors.phone ? <p className="text-sm text-destructive" role="alert">{errors.phone}</p> : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="complete-birthdate">Születési dátum</Label>
              <DatePicker
                id="complete-birthdate"
                required
                max={todayValue()}
                yearSelect
                value={birthdate}
                onChange={(value) => {
                  setBirthdate(value)
                  clear("birthdate")
                }}
                aria-invalid={!!errors.birthdate}
              />
              {errors.birthdate ? (
                <p className="text-sm text-destructive" role="alert">{errors.birthdate}</p>
              ) : (
                <p className="text-sm text-muted-foreground">Csak 18 év felett lehet regisztrálni.</p>
              )}
            </div>

            {skipper ? null : (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-medium leading-none">Tapasztalati szint</legend>
                {LEVELS.map((value) => {
                  const selected = level === value
                  return (
                    <label
                      key={value}
                      className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2 text-base font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-ink ${
                        selected ? "border-brand-ink bg-brand-soft ring-1 ring-brand-ink" : "border-border hover:border-brand/40"
                      }`}
                    >
                      {LEVEL_LABELS[value]}
                      <input
                        type="radio"
                        name="complete-level"
                        value={value}
                        checked={selected}
                        onChange={() => {
                          setLevel(value)
                          clear("level")
                        }}
                        className="h-5 w-5 shrink-0 accent-brand-ink outline-none"
                      />
                    </label>
                  )
                })}
                {errors.level ? <p className="text-sm text-destructive" role="alert">{errors.level}</p> : null}
              </fieldset>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-start gap-3 text-sm leading-relaxed">
              <input
                id="complete-terms"
                type="checkbox"
                checked={terms}
                onChange={(event) => {
                  setTerms(event.target.checked)
                  clear("terms")
                }}
                aria-invalid={!!errors.terms}
                className={`mt-0.5 h-5 w-5 shrink-0 accent-brand-ink ${errors.terms ? "outline outline-2 outline-destructive" : ""}`}
              />
              <label htmlFor="complete-terms">
                Kijelentem, hogy elmúltam 18 éves, az{" "}
                <Link href="/aszf" target="_blank" rel="noopener" className="font-medium text-brand-ink underline underline-offset-2">
                  Általános Szerződési Feltételeket
                </Link>{" "}
                elolvastam és elfogadom, és az{" "}
                <Link href="/adatkezelesi-tajekoztato" target="_blank" rel="noopener" className="font-medium text-brand-ink underline underline-offset-2">
                  Adatkezelési Tájékoztatót
                </Link>{" "}
                megismertem.
              </label>
            </div>
            {errors.terms ? <p className="text-sm text-destructive" role="alert">{errors.terms}</p> : null}
          </div>

          {formError ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2.5">
            <Button type="submit" disabled={saving || leaving} className="h-12 w-full bg-accent! text-base font-semibold text-accent-foreground! hover:bg-accent/90!">
              {saving ? "Mentés..." : "Kész, tovább"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">Utána oda viszünk vissza, ahonnan elindultál.</p>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={saving || leaving}
              className="min-h-11 self-center text-[15px] font-medium text-muted-foreground underline-offset-4 hover:underline disabled:opacity-60"
            >
              Mégsem, kilépek
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
