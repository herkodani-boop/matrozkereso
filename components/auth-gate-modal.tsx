"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Anchor, Mail, Lock, UserPlus, ArrowLeft, Sailboat, ImagePlus, CheckCircle2, KeyRound, X } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { supabase } from "@/lib/supabase"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DatePicker } from "@/components/ui/date-picker"
import { BoatTypeInput } from "@/components/boat-type-input"
import { PlaceInput } from "@/components/place-input"
import { findProfanity, PROFANITY_ERROR } from "@/lib/profanity"
import { requestModeration } from "@/lib/moderation-client"

import { BrowseListingRow } from "@/components/browse/listing-row"
import type { ListingRow } from "@/lib/browse-listings"
import { readPendingApplication, type PendingApplication } from "@/components/listing/application"
import type { AlertCondition } from "@/lib/listing-alert-condition"
import { CrewCountStepper, RolePicker } from "@/components/listing/form-fields"
import { ShareContent, type SharedListing } from "@/components/listing/share"
import { ListingImageFocusPicker } from "@/components/listing-image-focus-picker"
import { birthdateError } from "@/lib/age"
import { isValidPhoneNumber } from "@/lib/phone"
import { TERMS_ERROR } from "@/lib/profile-completion"
import { SOCIAL_PROVIDERS } from "@/lib/social-login"
import { SocialLoginButtons } from "@/components/social-login-buttons"
import { useNativePlatform } from "@/components/native-app-bridge"
import { authErrorMessage, authRetryAfterSeconds, isExistingAccount, isWrongLogin } from "@/lib/auth-messages"
import { ensureProfile } from "@/lib/profile"
import { crewRoleLabel } from "@/lib/crew-roles"
import { placeName } from "@/lib/event-format"
import { formatListingDate } from "@/lib/open-listings"
import { listingDateText, listingPath, listingShareTitle, MAX_NOTE_LENGTH } from "@/lib/listing"

// Ugyanarra a címre a Supabase percenként egy megerősítő levelet küld; addig a gomb visszaszámol.
const RESEND_WAIT_SECONDS = 60

const levelOptions: Record<string, string> = {
  kezdo: "Kezdő",
  halado: "Haladó",
  profi: "Profi - Versenyző",
}

function getTodayDateInputValue() {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, "0")
  const day = String(today.getDate()).padStart(2, "0")
  return `${today.getFullYear()}-${month}-${day}`
}

function getTomorrowDateInputValue() {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const month = String(tomorrow.getMonth() + 1).padStart(2, "0")
  const day = String(tomorrow.getDate()).padStart(2, "0")
  return `${tomorrow.getFullYear()}-${month}-${day}`
}


type ListingMode = "segito" | "posztok"

const listingModeOptions: { value: ListingMode; title: string; description: string }[] = [
  { value: "segito", title: "Segítő kezeket", description: "Bárkit szívesen látsz, a fedélzeten megtanítod." },
  { value: "posztok", title: "Konkrét posztokra", description: "Pl. kormányost vagy orrembert keresel." },
]

async function triggerWelcomeEmail() {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session?.access_token) return

    await fetch("/api/auth/welcome", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
    })
  } catch (error) {
    console.error("Üdvözlő email kiváltása nem sikerült:", error)
  }
}

const listingCommitmentOptions: { value: string; label: string }[] = [
  { value: "egy-verseny", label: "Egy eseményre" },
  { value: "szezon", label: "Egész szezonra" },
]

const HU_SHORT_MONTHS = ["jan", "febr", "márc", "ápr", "máj", "jún", "júl", "aug", "szept", "okt", "nov", "dec"]

function formatShortMonth(dateValue: string) {
  const month = Number(dateValue.slice(5, 7))
  return HU_SHORT_MONTHS[month - 1] ?? ""
}

function formatDayOfMonth(dateValue: string) {
  const day = Number(dateValue.slice(8, 10))
  return day > 0 ? String(day) : ""
}

const crewTypeOptions: { value: string; label: string }[] = [
  { value: "verprofi", label: "Profi versenyzés" },
  { value: "amator", label: "Amatőr versenyzés / Tanulás" },
  { value: "tura", label: "Túra / Hobbi vitorlázás" },
]

type View = "login" | "register" | "boat" | "listing" | "preview" | "forgot"
type Mode = "sailor" | "skipper"
type AuthFieldErrors = Partial<Record<
  "email" | "password" | "fullName" | "phone" | "birthdate" | "terms" |
  "boatName" | "boatClass" | "boatHarbor" | "boatCrewSize" | "submit",
  string
>>

export function AuthGateModal({
  open,
  onOpenChange,
  application = null,
  listingAlert = null,
  mode = "sailor",
  teamInvite = false,
  inviteEmail = null,
  initialView,
  returnTo,
  boatId,
  boatImageUrl,
  boatDisplayName,
  userId,
  onListingCreated,
  prefill,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  // A belépés előtt megírt jelentkezés. Regisztrációnál a fiók is megőrzi, mert a megerősítő levelet sokan másik
  // böngészőben nyitják meg (components/listing/application.ts).
  application?: PendingApplication | null
  // A Szabad helyeken kért „Szólj, ha lesz ilyen hely”: regisztrációnál a fiók megőrzi, és a megerősítés után magától
  // bekapcsol (components/listing-alerts/pending-alert.tsx).
  listingAlert?: AlertCondition | null
  mode?: Mode
  teamInvite?: boolean
  inviteEmail?: string | null
  initialView?: View
  returnTo?: string
  boatId?: string
  boatImageUrl?: string | null
  boatDisplayName?: string | null
  userId?: string
  onListingCreated?: () => void
  prefill?: {
    eventId?: string
    title?: string
    location?: string
    startDate?: string
    endDate?: string
    oneDay?: boolean
  } | null
}) {
  const router = useRouter()
  const [view, setView] = useState<View>("login")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [fullName, setFullName] = useState("")
  const [phone, setPhone] = useState("")
  const [birthdate, setBirthdate] = useState("")
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [level, setLevel] = useState<string>("kezdo")
  const [boatNameValue, setBoatNameValue] = useState("")
  const [boatClassValue, setBoatClassValue] = useState("")
  const [boatHarbor, setBoatHarbor] = useState("")
  const [boatCrewSize, setBoatCrewSize] = useState("")
  const [crewType, setCrewType] = useState<string>("amator")
  const [listingCommitment, setListingCommitment] = useState<string>("egy-verseny")
  const [listingEventId, setListingEventId] = useState<string | null>(null)
  const [isEventPrefilledListing, setIsEventPrefilledListing] = useState(false)
  const [listingMode, setListingMode] = useState<ListingMode>("segito")
  const [listingPosts, setListingPosts] = useState<string[]>([])
  const [listingCrewNeeded, setListingCrewNeeded] = useState(2)
  const [listingBeginnerFriendly, setListingBeginnerFriendly] = useState(true)
  const [listingFocus, setListingFocus] = useState({ x: 50, y: 50 })
  const [listingNote, setListingNote] = useState("")
  const [listingTitle, setListingTitle] = useState("")
  const [listingLocation, setListingLocation] = useState("")
  const [listingStartDate, setListingStartDate] = useState("")
  const [listingEndDate, setListingEndDate] = useState("")
  // Egy eseményre alapból egynapos; a „Többnapos esemény” jelölő hozza elő az utolsó napot (mint az eseményablakban).
  const [listingOneDay, setListingOneDay] = useState(true)
  const [published, setPublished] = useState<SharedListing | null>(null)
  const [loading, setLoading] = useState(false)
  const [resetEmailSent, setResetEmailSent] = useState(false)
  const [confirmationRequired, setConfirmationRequired] = useState(false)
  const [confirmationEmail, setConfirmationEmail] = useState("")
  const [resendLoading, setResendLoading] = useState(false)
  const [resendSent, setResendSent] = useState(false)
  const [resendError, setResendError] = useState<string | null>(null)
  const [resendReadyAt, setResendReadyAt] = useState(0)
  const [clock, setClock] = useState(() => Date.now())
  // Rossz jelszó vagy még nem létező fiók: a hiba alatt a regisztrációt is felkínáljuk.
  const [suggestRegister, setSuggestRegister] = useState(false)
  const [isListingSaving, setIsListingSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [authErrors, setAuthErrors] = useState<AuthFieldErrors>({})
  const [listingErrors, setListingErrors] = useState<{
    title?: string
    location?: string
    startDate?: string
    endDate?: string
    post?: string
    level?: string
    submit?: string
  }>({})

  // A Google- vagy Facebook-belépés innen tér vissza; ha nincs megadva, a mostani oldalra. E-mailes csapatmeghívónál
  // nincs ilyen gomb: a meghívó a meghívott címre szól, más fiókkal belépve nem találna rá.
  const socialNext = returnTo ?? (application ? `/hirdetes/${application.listingId}` : mode === "skipper" ? "/kapitany-dashboard" : undefined)
  // A telefonos alkalmazásban egyelőre nincs közösségi belépés (components/social-login-buttons.tsx).
  const inNativeApp = useNativePlatform() !== null
  const showSocial = SOCIAL_PROVIDERS.length > 0 && !(teamInvite && inviteEmail) && !inNativeApp

  // Ide vezet vissza a megerősítő levél (supabase/templates/confirmation.html).
  function getConfirmationRedirectUrl() {
    const url = new URL("/auth/confirm", window.location.origin)
    url.searchParams.set("next", returnTo ?? (mode === "skipper" ? "/kapitany-dashboard" : "/"))
    return url.toString()
  }

  function clearAuthError(field: keyof AuthFieldErrors) {
    setAuthErrors((previous) => ({ ...previous, [field]: undefined }))
  }

  function resetFormState() {
    setEmail("")
    setPassword("")
    setFullName("")
    setPhone("")
    setBirthdate("")
    setTermsAccepted(false)
    setLevel("kezdo")
    setResetEmailSent(false)
    setConfirmationRequired(false)
    setConfirmationEmail("")
    setResendLoading(false)
    setResendSent(false)
    setResendError(null)
    setResendReadyAt(0)
    setSuggestRegister(false)
    setLoading(false)
    setFormError(null)
    setAuthErrors({})
    setBoatNameValue("")
    setBoatClassValue("")
    setBoatHarbor("")
    setBoatCrewSize("")
    setCrewType("amator")
    setListingTitle("")
    setListingEventId(null)
    setListingLocation("")
    setListingStartDate("")
    setListingEndDate("")
    setListingOneDay(true)
    setListingCommitment("egy-verseny")
    setListingMode("segito")
    setListingPosts([])
    setListingCrewNeeded(2)
    setListingBeginnerFriendly(true)
    setListingFocus({ x: 50, y: 50 })
    setListingNote("")
    setListingErrors({})
    setIsListingSaving(false)
  }

  // A kezdőbarát jelölés a meglévő experience_level mezőbe kerül.
  const listingLevel = listingBeginnerFriendly ? "kezdo" : "halado"
  const listingPositions = listingMode === "segito" ? ["mancsaft"] : listingPosts
  const isListingFlow = view === "listing" || view === "preview"
  // Eseményből indítva az adatai csak látszanak; a hibájuk (például ma kezdődik) alattuk jelenik meg.
  const listingEventError = listingErrors.title ?? listingErrors.location ?? listingErrors.startDate ?? listingErrors.endDate

  // Az újraküldés gombja másodpercenként számol vissza, amíg a Supabase nem enged új levelet.
  useEffect(() => {
    if (resendReadyAt <= Date.now()) return
    const timer = window.setInterval(() => {
      setClock(Date.now())
      if (Date.now() >= resendReadyAt) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendReadyAt])
  const resendWait = Math.min(RESEND_WAIT_SECONDS, Math.max(0, Math.ceil((resendReadyAt - clock) / 1000)))

  function startResendWait(seconds: number) {
    const now = Date.now()
    setClock(now)
    setResendReadyAt(now + seconds * 1000)
  }

  // Megnyitáskor a kért nézetre ugrunk; skipper esetén alapból a regisztráció.
  useEffect(() => {
    if (!open) {
      return
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- megnyitáskor az űrlap alaphelyzetbe áll
    resetFormState()
    setPublished(null)
    setView(initialView ?? (mode === "skipper" ? "register" : "login"))

    if (inviteEmail) {
      setEmail(inviteEmail)
    }

    if (prefill) {
      setListingEventId(prefill.eventId ?? null)
      setListingTitle(prefill.title ?? "")
      setListingLocation(prefill.location ?? "")
      setListingStartDate(prefill.startDate ?? "")
      setListingEndDate(prefill.endDate ?? "")
      setListingOneDay(Boolean(prefill.oneDay))
      setListingCommitment("egy-verseny")
      setIsEventPrefilledListing(true)
    } else {
      setIsEventPrefilledListing(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a később megérkező inviteEmail ne törölje a kitöltött űrlapot
  }, [open, mode, initialView, prefill])

  // A meghívott címe lekérdezés után érkezik, így az ablak addigra már nyitva lehet: külön is beírjuk, a többi mező marad.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a később megérkező cím kerül a mezőbe
    if (open && inviteEmail) setEmail(inviteEmail)
  }, [open, inviteEmail])

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!email.trim()) {
      setFormError("Az e-mail cím megadása kötelező.")
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Adj meg egy érvényes e-mail címet.")
      return
    }
    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) {
        console.error("Jelszó-visszaállítási hiba:", error)
        setFormError(authErrorMessage(error, "A levelet nem sikerült elküldeni. Próbáld újra."))
        return
      }
      setResetEmailSent(true)
    } catch (err) {
      setFormError(authErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    setAuthErrors({})
    setSuggestRegister(false)

    const errors: AuthFieldErrors = {}
    if (!email.trim()) errors.email = "Az e-mail cím megadása kötelező."
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Adj meg egy érvényes e-mail címet."
    if (!password) errors.password = "A jelszó megadása kötelező."
    if (Object.keys(errors).length > 0) {
      setAuthErrors(errors)
      return
    }

    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })

      if (error) {
        if (error.code === "email_not_confirmed" || error.message.toLowerCase().includes("email not confirmed")) {
          setConfirmationEmail(email.trim())
          setConfirmationRequired(true)
          return
        }
        // A rossz jelszó vagy a még nem létező fiók a felhasználó tévedése, nem az oldal hibája: nem kerül a hibanaplóba.
        const wrongLogin = isWrongLogin(error)
        if (!wrongLogin) console.error("Bejelentkezési hiba:", error)
        setAuthErrors({ password: authErrorMessage(error, "A bejelentkezés nem sikerült. Próbáld újra.") })
        setSuggestRegister(wrongLogin)
        return
      }

      if (!data.user.email_confirmed_at) {
        await supabase.auth.signOut({ scope: "local" })
        setConfirmationEmail(data.user.email ?? email.trim())
        setConfirmationRequired(true)
        return
      }

      // Aki a megerősítő levelet másik eszközön nyitotta meg, annak itt jön létre a profilja.
      if (await ensureProfile(data.user)) window.dispatchEvent(new Event("profile-updated"))

      handleOpenChange(false)
      if (mode === "skipper") {
        router.push("/kapitany-dashboard")
        return
      }

      // Aki jelentkezés közben regisztrált, de a megerősítés után máshol lép be, azt a hirdetéshez visszük: ott megy el.
      const pending = readPendingApplication(data.user)
      const target = returnTo ?? (pending && !teamInvite ? `/hirdetes/${pending.listingId}` : null)
      if (target) {
        router.replace(target)
        return
      }

      router.refresh()
    } catch (err) {
      setAuthErrors({ submit: authErrorMessage(err) })
    } finally {
      setLoading(false)
    }
  }

  async function handleResendConfirmation() {
    if (!confirmationEmail || resendWait > 0) return
    setResendLoading(true)
    setResendError(null)
    setResendSent(false)

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: confirmationEmail,
        options: { emailRedirectTo: getConfirmationRedirectUrl() },
      })

      if (error) {
        // Nemrég ment levél erre a címre (például egy másik ablakban): ez nem hiba, a gomb visszaszámol.
        const wait = authRetryAfterSeconds(error)
        if (wait) {
          startResendWait(wait)
          return
        }
        console.error("Megerősítő levél újraküldési hiba:", error)
        setResendError(authErrorMessage(error, "A levelet nem sikerült újraküldeni. Próbáld újra."))
        return
      }

      setResendSent(true)
      startResendWait(RESEND_WAIT_SECONDS)
    } catch (err) {
      setResendError(authErrorMessage(err))
    } finally {
      setResendLoading(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    setAuthErrors({})
    const errors: AuthFieldErrors = {}
    if (!fullName.trim()) errors.fullName = "A teljes név megadása kötelező."
    else if (findProfanity(fullName)) errors.fullName = PROFANITY_ERROR
    if (!email.trim()) errors.email = "Az e-mail cím megadása kötelező."
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Adj meg egy érvényes e-mail címet."
    if (password.length < 8) errors.password = "A jelszónak legalább 8 karakter hosszúnak kell lennie."
    if (!phone.trim()) errors.phone = "A telefonszám megadása kötelező."
    else if (!isValidPhoneNumber(phone)) errors.phone = "Adj meg egy érvényes telefonszámot (7–15 számjegy)."
    const birthdateProblem = birthdateError(birthdate)
    if (birthdateProblem) errors.birthdate = birthdateProblem
    if (!termsAccepted) errors.terms = TERMS_ERROR
    if (Object.keys(errors).length > 0) {
      setAuthErrors(errors)
      return
    }

    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: getConfirmationRedirectUrl(),
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            birthdate,
            role: mode === "skipper" ? "skipper" : "mancsaft",
            // A kapitánytól itt nem kérdezzük; a kezdőlap később kéri a hiányzó profiladatot.
            level: mode === "skipper" ? null : level,
            ...(application ? { pending_application: { ...application, at: Date.now() } } : {}),
            ...(listingAlert ? { pending_listing_alert: { ...listingAlert, at: Date.now() } } : {}),
          },
        },
      })

      if (error) {
        console.error("Regisztrációs hiba:", error)
        const message = authErrorMessage(error, "A regisztráció nem sikerült. Próbáld újra.")
        setAuthErrors(error.code === "weak_password" ? { password: message } : { email: message })
        return
      }
      if (!data.user || isExistingAccount(data.user)) {
        setAuthErrors({ email: authErrorMessage({ code: "user_already_exists" }) })
        return
      }

      if (!data.user.email_confirmed_at || !data.session) {
        if (data.session) await supabase.auth.signOut({ scope: "local" })
        setConfirmationEmail(email.trim())
        setConfirmationRequired(true)
        // A levél most ment ki; egy percig nem kérhető újra.
        startResendWait(RESEND_WAIT_SECONDS)
        return
      }

      // Ide csak akkor jutunk, ha a projektben ki van kapcsolva a megerősítő levél.
      if (!(await ensureProfile(data.user))) {
        setAuthErrors({ submit: "A profilodat nem sikerült elmenteni. Jelentkezz be, és újra megpróbáljuk." })
        return
      }
      window.dispatchEvent(new Event("profile-updated"))
      void triggerWelcomeEmail()
      handleOpenChange(false)
      if (mode === "skipper") router.push("/kapitany-dashboard")
      else if (returnTo) router.replace(returnTo)
    } catch (err) {
      console.error("Regisztrációs hiba:", err)
      setAuthErrors({ submit: authErrorMessage(err) })
    } finally {
      setLoading(false)
    }
  }

  function handleBoatSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errors: AuthFieldErrors = {}
    if (!boatNameValue.trim()) errors.boatName = "A hajó neve kötelező."
    if (!boatClassValue.trim()) errors.boatClass = "A hajó típusa kötelező."
    if (!boatHarbor.trim()) errors.boatHarbor = "A bázis kikötő megadása kötelező."
    if (findProfanity(boatNameValue)) errors.boatName = PROFANITY_ERROR
    if (findProfanity(boatClassValue)) errors.boatClass = PROFANITY_ERROR
    if (findProfanity(boatHarbor)) errors.boatHarbor = PROFANITY_ERROR
    if (!boatCrewSize || !Number.isInteger(Number(boatCrewSize)) || Number(boatCrewSize) < 1 || Number(boatCrewSize) > 30) {
      errors.boatCrewSize = "1 és 30 közötti egész legénységi létszámot adj meg."
    }
    if (Object.keys(errors).length > 0) {
      setAuthErrors(errors)
      return
    }
    setAuthErrors({})
    // A hajó adatainak mentése után a szabad hely hirdetése következik be.
    setView("listing")
  }

  async function handleListingSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    const newErrors: typeof listingErrors = {}

    if (!listingTitle.trim()) {
      newErrors.title = "Hirdetés címe megadása kötelező."
    }

    if (!listingLocation.trim()) {
      newErrors.location = "Helyszín megadása kötelező."
    }

    if (findProfanity(listingTitle)) newErrors.title = PROFANITY_ERROR
    if (findProfanity(listingLocation)) newErrors.location = PROFANITY_ERROR
    if (findProfanity(listingNote)) newErrors.submit = "A kapitányi megjegyzésben nem megengedett szó van. Kérlek, fogalmazd át."

    const season = listingCommitment === "szezon"
    if (!listingStartDate) {
      newErrors.startDate = season ? "Szezon kezdő dátuma kötelező." : "Kezdő nap megadása kötelező."
    } else if (listingStartDate < getTomorrowDateInputValue()) {
      newErrors.startDate = season ? "A szezon kezdete nem lehet mai vagy múltbeli." : "A kezdő nap nem lehet mai vagy múltbeli."
    }

    // Egynapos eseménynél nincs utolsó nap, a rejtett mezőt nem ellenőrizzük.
    if (!listingOneDay) {
      if (!listingEndDate) {
        newErrors.endDate = season ? "Szezon záró dátuma megadása kötelező." : "Többnapos eseménynél az utolsó nap is kötelező."
      } else if (listingEndDate < getTomorrowDateInputValue()) {
        newErrors.endDate = season ? "A szezon vége nem lehet mai vagy múltbeli." : "Az utolsó nap nem lehet mai vagy múltbeli."
      } else if (listingStartDate && listingEndDate < listingStartDate) {
        newErrors.endDate = season ? "A szezon vége nem lehet korábbi a kezdeténél." : "Az utolsó nap nem lehet korábbi a kezdő napnál."
      }
    }

    if (listingPositions.length === 0) {
      newErrors.post = "Jelölj be legalább egy posztot, vagy válaszd a segítő kezeket."
    }

    if (!boatId) {
      newErrors.submit = "A hajó azonosítója nem található."
    }

    if (!userId) {
      newErrors.submit = "Be kell jelentkezned a hirdetés közzétételéhez."
    }

    if (Object.keys(newErrors).length > 0) {
      setListingErrors(newErrors)
      return
    }

    setListingErrors({})

    if (view === "listing") {
      setView("preview")
      return
    }

    setIsListingSaving(true)

    try {
      const positions = listingPositions
      const endDate = !listingOneDay && listingEndDate ? listingEndDate : null
      const listingPayload = {
        boat_id: boatId,
        event_id: listingEventId,
        user_id: userId,
        title: listingTitle.trim(),
        date_text: listingDateText(listingStartDate, endDate),
        start_date: listingStartDate,
        end_date: endDate,
        commitment: listingCommitment,
        location: placeName(listingLocation),
        positions,
        experience_level: listingLevel,
        crew_needed: listingCrewNeeded,
        captain_note: listingNote.trim() || null,
        // Nincs jelentkezői korlát; az oszlop alapértéke (25) csak a régi hirdetéseké.
        max_applicants: null,
        image_focus_x: Math.round(listingFocus.x),
        image_focus_y: Math.round(listingFocus.y),
        created_at: new Date().toISOString(),
      }

      const { data: saved, error } = await supabase.from("ads").insert([listingPayload]).select("id").single()

      if (error) {
        console.error("Hirdetés mentési hiba:", error)
        setListingErrors({ submit: "A hirdetést nem sikerült közzétenni. Próbáld újra." })
        return
      }

      requestModeration("listing", String(saved.id))
      onListingCreated?.()
      setPublished({
        path: listingPath({ id: String(saved.id), title: listingPayload.title }),
        shareTitle: listingShareTitle({ title: listingPayload.title, crewNeeded: listingCrewNeeded, commitment: listingCommitment, startDate: listingStartDate, endDate }),
      })
    } finally {
      setIsListingSaving(false)
    }
  }

  function buildPreviewListing(): ListingRow {
    const startDate = listingStartDate || null
    const endDate = !listingOneDay && listingEndDate ? listingEndDate : null
    return {
      id: "preview",
      isOwnListing: false,
      boatName: boatDisplayName || "Hajó",
      boatType: boatClassValue.trim(),
      harbor: boatHarbor.trim(),
      image: boatImageUrl || null,
      imageFocusX: listingFocus.x,
      imageFocusY: listingFocus.y,
      commitment: (listingCommitment === "szezon" ? "szezon" : "egy-verseny") as ListingRow["commitment"],
      event: listingTitle.trim(),
      location: placeName(listingLocation),
      date: formatListingDate(startDate, endDate, ""),
      startDate,
      endDate,
      createdAt: null,
      roles: listingPositions,
      crewNeeded: listingCrewNeeded,
      level: listingLevel,
      applicationStatus: null,
      maxApplicants: null,
      activeApplicationCount: 0,
    }
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next)
    if (!next) {
      resetFormState()
      // Visszaállítjuk az alapnézetre, amikor bezárul.
      setTimeout(() => {
        setView(mode === "skipper" ? "register" : "login")
        setPublished(null)
      }, 200)
    }
  }

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        sheet={published !== null}
        showCloseButton={!isListingFlow && !published}
        className={`max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] p-0 ${
          published ? "sm:max-w-md" : isListingFlow ? "rounded-2xl sm:max-w-2xl" : "rounded-2xl sm:max-w-lg"
        }`}
      >
        {confirmationRequired ? (
          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <DialogHeader className="gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </div>
              <DialogTitle className="text-balance text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Erősítsd meg az e-mail-címedet
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                Küldtünk egy levelet erre a címre: <span className="font-medium text-foreground">{confirmationEmail}</span>.
                Kattints a benne lévő gombra, {application ? "és azonnal elküldjük a jelentkezésedet" : listingAlert ? "és bekapcsoljuk az értesítést" : "utána tudsz belépni"}. Ha pár perc múlva sincs meg, nézd meg a spam mappát is.
              </DialogDescription>
            </DialogHeader>

            {resendSent ? <output className="text-sm text-emerald-700 dark:text-success-ink">Újraküldtük a levelet.</output> : null}
            {resendError ? <p className="text-sm text-destructive" role="alert">{resendError}</p> : null}

            {/* Várakozás közben semleges, de jól olvasható: a halványított türkiz gombon a visszaszámlálás alig látszott. */}
            <Button
              type="button"
              size="lg"
              disabled={resendLoading || resendWait > 0}
              onClick={handleResendConfirmation}
              className={`h-11 w-full text-base tabular-nums ${
                resendWait > 0
                  ? "border-border bg-secondary! text-muted-foreground! disabled:opacity-100"
                  : "bg-accent! text-accent-foreground! hover:bg-accent/90!"
              }`}
            >
              {resendLoading ? "Küldés..." : resendWait > 0 ? `Újraküldés ${resendWait} mp múlva` : "Levél újraküldése"}
            </Button>
          </div>
        ) : published ? (
          <ShareContent listing={published} published />
        ) : view === "login" ? (
          <>
            <div className="flex flex-col gap-6 p-6 sm:p-8">
              <DialogHeader className="gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Anchor className="h-5 w-5" aria-hidden="true" />
                </div>
                <DialogTitle className="text-balance text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {application ? "A jelentkezéshez lépj be" : teamInvite ? "A csatlakozáshoz lépj be" : "Bejelentkezés"}
                </DialogTitle>
                <DialogDescription className="text-pretty leading-relaxed">
                  {application
                    ? "Amit beírtál, megőriztük, és belépés után elküldjük."
                    : teamInvite
                      ? "Ha még nincs fiókod, lent ingyen létrehozhatod."
                      : showSocial
                        ? "Lépj be egy kattintással, vagy az e-mail-címeddel és a jelszavaddal."
                        : "Lépj be az e-mail-címeddel és a jelszavaddal."}
                </DialogDescription>
              </DialogHeader>

              {showSocial ? <SocialLoginButtons next={socialNext} application={application} skipper={mode === "skipper"} /> : null}

              <form noValidate onSubmit={handleLogin} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="auth-email">Email cím</Label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="nev@example.hu"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        clearAuthError("email")
                      }}
                      readOnly={teamInvite && Boolean(inviteEmail)}
                      className={`h-11 pl-9 ${teamInvite && inviteEmail ? "bg-secondary/60" : ""}`}
                      aria-invalid={!!authErrors.email}
                    />
                  </div>
                  {authErrors.email ? <p className="text-sm text-destructive" role="alert">{authErrors.email}</p> : null}
                  {teamInvite && inviteEmail ? (
                    <p className="text-xs text-muted-foreground">Ezt az e-mail címet a meghívó alapján töltöttük ki, nem módosítható.</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="auth-password">Jelszó</Label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="auth-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        clearAuthError("password")
                      }}
                      className="h-11 pl-9"
                      aria-invalid={!!authErrors.password}
                    />
                  </div>
                  {authErrors.password ? <p className="text-sm text-destructive" role="alert">{authErrors.password}</p> : null}
                  {authErrors.password && suggestRegister ? (
                    <p className="text-sm text-muted-foreground">
                      Még nem regisztráltál?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          // A beírt címmel együtt: valószínűleg ezzel akar regisztrálni.
                          setFormError(null)
                          setAuthErrors({})
                          setSuggestRegister(false)
                          setPassword("")
                          setView("register")
                        }}
                        className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-accent"
                      >
                        Profil létrehozása
                      </button>
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="h-11 w-full bg-accent! text-base text-accent-foreground! hover:bg-accent/90!"
                >
                  {loading ? "Bejelentkezés..." : "Bejelentkezés"}
                </Button>

                {authErrors.submit ? <p className="text-sm text-destructive" role="alert">{authErrors.submit}</p> : null}

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setFormError(null); setAuthErrors({}); setView("forgot") }}
                    className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    Elfelejtettem a jelszavam
                  </button>
                </div>
              </form>
            </div>

            <div className="flex flex-col gap-3 border-t border-border bg-secondary/60 p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-accent ring-1 ring-border">
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Új vagy még?</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    A regisztráció ingyenes, és egy percig tart.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 w-full text-base"
                onClick={() => {
                  setFormError(null)
                  setAuthErrors({})
                  setEmail("")
                  setPassword("")
                  setView("register")
                }}
              >
                Profil létrehozása
              </Button>
            </div>
          </>
        ) : view === "forgot" ? (
          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <DialogHeader className="gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <DialogTitle className="text-balance text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Jelszó visszaigénylése
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                Add meg a regisztrációhoz használt e-mail címet, és küldünk egy visszaigénylő linket.
              </DialogDescription>
            </DialogHeader>

            {resetEmailSent ? (
              <div className="flex flex-col items-center gap-4 py-4 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-success-soft dark:text-success-ink">
                  <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                </div>
                <p className="font-semibold text-foreground">Elküldtük a levelet</p>
                <p className="text-sm text-muted-foreground">
                  Ha ezzel a címmel van fiókod, pár percen belül megérkezik. Nézd meg a spam mappát is. A levélben lévő
                  linken adhatsz meg új jelszót.
                </p>
                <button
                  type="button"
                  onClick={() => { setResetEmailSent(false); setView("login") }}
                  className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Vissza a bejelentkezéshez
                </button>
              </div>
            ) : (
              <form noValidate onSubmit={handleForgotPassword} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="magic-link-email">E-mail cím</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="magic-link-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="nev@example.hu"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setFormError(null)
                      }}
                      className="h-11 pl-9"
                      aria-invalid={!!formError}
                    />
                  </div>
                  {formError ? <p className="text-sm text-destructive" role="alert">{formError}</p> : null}
                </div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="h-11 w-full bg-accent! text-base text-accent-foreground! hover:bg-accent/90!"
                >
                  {loading ? "Küldés..." : "Link elküldése"}
                </Button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setFormError(null); setAuthErrors({}); setView("login") }}
                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Vissza a bejelentkezéshez
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : view === "register" ? (
          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <DialogHeader className="gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <UserPlus className="h-5 w-5" aria-hidden="true" />
              </div>
              <DialogTitle className="text-balance text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {application ? "Már csak egy fiók kell" : mode === "skipper" ? "Kapitány profil létrehozása" : "Matrózkereső profil létrehozása"}
              </DialogTitle>
              {application ? (
                <DialogDescription className="text-pretty leading-relaxed">
                  A jelentkezésedet megőriztük. Amint megerősíted az e-mail-címedet, elküldjük a kapitánynak.
                </DialogDescription>
              ) : null}
              {mode === "skipper" ? (
                <DialogDescription className="text-pretty leading-relaxed">
                  Add meg az alapadataidat, majd a következő lépésben regisztráld a hajódat és a szabad helyet.
                </DialogDescription>
              ) : null}
            </DialogHeader>

            {showSocial ? <SocialLoginButtons next={socialNext} application={application} skipper={mode === "skipper"} /> : null}

            <form noValidate onSubmit={handleRegister} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="reg-name">Teljes név</Label>
                  <Input
                    id="reg-name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Pl. Kovács Anna"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value)
                      clearAuthError("fullName")
                    }}
                    className="h-11"
                    aria-invalid={!!authErrors.fullName}
                  />
                  {authErrors.fullName ? <p className="text-sm text-destructive" role="alert">{authErrors.fullName}</p> : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-email">E-mail cím</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="nev@example.hu"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      clearAuthError("email")
                    }}
                    readOnly={teamInvite && Boolean(inviteEmail)}
                    className={`h-11 ${teamInvite && inviteEmail ? "bg-secondary/60" : ""}`}
                    aria-invalid={!!authErrors.email}
                  />
                  {authErrors.email ? <p className="text-sm text-destructive" role="alert">{authErrors.email}</p> : null}
                  {teamInvite && inviteEmail ? (
                    <p className="text-xs text-muted-foreground">Ezt az e-mail címet a meghívó alapján töltöttük ki, nem módosítható.</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-password">Jelszó</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      clearAuthError("password")
                    }}
                    className="h-11"
                    aria-invalid={!!authErrors.password}
                  />
                  {authErrors.password ? <p className="text-sm text-destructive" role="alert">{authErrors.password}</p> : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-phone">Telefonszám</Label>
                  <Input
                    id="reg-phone"
                    type="tel"
                    required
                    pattern={"\\+?[0-9\\s().-]{7,25}"}
                    title="Adj meg egy érvényes telefonszámot (7–15 számjegy)."
                    autoComplete="tel"
                    placeholder="+36..."
                    value={phone}
                    onChange={(e) => {
                      const value = e.target.value
                      setPhone(value)
                      e.currentTarget.setCustomValidity(
                        value.trim() && !isValidPhoneNumber(value)
                          ? "Adj meg egy érvényes telefonszámot (7–15 számjegy)."
                          : ""
                      )
                      clearAuthError("phone")
                    }}
                    className="h-11"
                    aria-invalid={!!authErrors.phone}
                  />
                  {authErrors.phone ? <p className="text-sm text-destructive" role="alert">{authErrors.phone}</p> : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-birthdate">Születési dátum</Label>
                  <DatePicker
                    id="reg-birthdate"
                    required
                    max={getTodayDateInputValue()}
                    yearSelect
                    value={birthdate}
                    onChange={(value) => {
                      setBirthdate(value)
                      clearAuthError("birthdate")
                    }}
                    aria-invalid={!!authErrors.birthdate}
                  />
                  {authErrors.birthdate ? <p className="text-sm text-destructive" role="alert">{authErrors.birthdate}</p> : null}
                </div>

                {mode === "skipper" ? null : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="reg-level">Tapasztalati szint</Label>
                      <Select value={level} onValueChange={(v) => setLevel(v as string)}>
                        <SelectTrigger id="reg-level" className="w-full data-[size=default]:h-11">
                          <SelectValue>{(v: string) => levelOptions[v] ?? "Válassz"}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(levelOptions).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                  </>
                )}
              </div>

              <div className="flex items-start gap-2 text-sm">
                <input
                  id="reg-terms"
                  type="checkbox"
                  required
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked)
                    clearAuthError("terms")
                  }}
                  aria-label="Az Általános Szerződési Feltételeket elolvastam és elfogadom, és az Adatkezelési Tájékoztatót megismertem."
                  aria-invalid={!!authErrors.terms}
                  className={`mt-1 h-4 w-4 shrink-0 accent-accent ${authErrors.terms ? "outline outline-2 outline-destructive" : ""}`}
                />
                <p className="leading-relaxed">
                  <label htmlFor="reg-terms" className="inline cursor-pointer font-normal">
                    Az{" "}
                  </label>
                  <a
                    href="/aszf"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-primary/80"
                  >
                    Általános Szerződési Feltételeket
                  </a>{" "}
                  <label htmlFor="reg-terms" className="inline cursor-pointer font-normal">
                    elolvastam és elfogadom, és az{" "}
                  </label>
                  <a
                    href="/adatkezelesi-tajekoztato"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-primary/80"
                  >
                    Adatkezelési Tájékoztatót
                  </a>{" "}
                  <label htmlFor="reg-terms" className="inline cursor-pointer font-normal">
                    megismertem.
                  </label>
                </p>
              </div>
              {authErrors.terms ? <p className="-mt-3 text-sm text-destructive" role="alert">{authErrors.terms}</p> : null}

              <Button
                type="submit"
                size="lg"
                className="mt-1 h-11 w-full bg-accent! text-base text-accent-foreground! hover:bg-accent/90!"
                disabled={loading}
              >
                {loading
                  ? "Regisztráció folyamatban…"
                  : teamInvite
                    ? "Regisztráció"
                    : mode === "skipper"
                      ? "Profil mentése és Hajó regisztrációja"
                      : "Profil létrehozása"}
              </Button>

              {authErrors.submit ? <p className="text-sm text-destructive" role="alert">{authErrors.submit}</p> : null}

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setPassword("")
                    setFormError(null)
                    setAuthErrors({})
                    setView("login")
                  }}
                  className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  {application ? "Már van fiókom, belépek" : mode === "skipper" ? "Már van fiókod? Bejelentkezés" : "Vissza a bejelentkezéshez"}
                </button>
              </div>
            </form>
          </div>
        ) : view === "boat" ? (
          <div className="flex flex-col gap-6 p-6 sm:p-8">
            <DialogHeader className="gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Sailboat className="h-5 w-5" aria-hidden="true" />
              </div>
              <DialogTitle className="text-balance text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Hajó regisztrációja
              </DialogTitle>
              <DialogDescription className="text-pretty leading-relaxed">
                Add meg a hajód fix adatait. Ezt csak egyszer kell kitöltened!
              </DialogDescription>
            </DialogHeader>

            <form noValidate onSubmit={handleBoatSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="boat-name">Hajó neve</Label>
                  <Input
                    id="boat-name"
                    type="text"
                    required
                    placeholder="Pl. Sirocco"
                    value={boatNameValue}
                    onChange={(e) => {
                      setBoatNameValue(e.target.value)
                      clearAuthError("boatName")
                    }}
                    className="h-11"
                    aria-invalid={!!authErrors.boatName}
                  />
                  {authErrors.boatName ? <p className="text-sm text-destructive" role="alert">{authErrors.boatName}</p> : null}
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="boat-class">Hajó típusa / Hajóosztály</Label>
                  <BoatTypeInput
                    id="boat-class"
                    required
                    placeholder="Pl. 70-es cirkáló, Bavaria 32"
                    value={boatClassValue}
                    onValueChange={(next) => {
                      setBoatClassValue(next)
                      clearAuthError("boatClass")
                    }}
                    invalid={!!authErrors.boatClass}
                  />
                  {authErrors.boatClass ? <p className="text-sm text-destructive" role="alert">{authErrors.boatClass}</p> : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="boat-harbor">Bázis kikötő</Label>
                  <PlaceInput
                    id="boat-harbor"
                    required
                    placeholder="Pl. Balatonfüred"
                    value={boatHarbor}
                    onValueChange={(next) => {
                      setBoatHarbor(next)
                      clearAuthError("boatHarbor")
                    }}
                    invalid={!!authErrors.boatHarbor}
                  />
                  {authErrors.boatHarbor ? <p className="text-sm text-destructive" role="alert">{authErrors.boatHarbor}</p> : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="boat-crew-size">Max legénységi létszám</Label>
                  <Input
                    id="boat-crew-size"
                    type="number"
                    min={1}
                    max={30}
                    placeholder="Pl. 8"
                    value={boatCrewSize}
                    onChange={(e) => {
                      setBoatCrewSize(e.target.value)
                      clearAuthError("boatCrewSize")
                    }}
                    className="h-11"
                    aria-invalid={!!authErrors.boatCrewSize}
                  />
                  {authErrors.boatCrewSize ? <p className="text-sm text-destructive" role="alert">{authErrors.boatCrewSize}</p> : null}
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <Label htmlFor="boat-photo">Hajó fotó</Label>
                  <label
                    htmlFor="boat-photo"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-6 text-center text-muted-foreground transition-colors hover:border-accent hover:text-accent"
                  >
                    <ImagePlus className="h-6 w-6" aria-hidden="true" />
                    <span className="text-sm font-medium">Kép feltöltése a hajóról</span>
                    <input id="boat-photo" type="file" accept="image/*" className="sr-only" />
                  </label>
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label>Csapat jellege</Label>
                  <div className="flex flex-col gap-2">
                    {crewTypeOptions.map((option) => {
                      const active = crewType === option.value
                      return (
                        <label
                          key={option.value}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                            active
                              ? "border-accent bg-accent/10 text-foreground"
                              : "border-border bg-card text-foreground hover:border-accent/60"
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              active ? "border-accent" : "border-muted-foreground"
                            }`}
                          >
                            {active ? <span className="h-2 w-2 rounded-full bg-accent" /> : null}
                          </span>
                          <input
                            type="radio"
                            name="crew-type"
                            value={option.value}
                            checked={active}
                            onChange={() => setCrewType(option.value)}
                            className="sr-only"
                          />
                          {option.label}
                        </label>
                      )
                    })}
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="mt-1 h-11 w-full bg-accent! text-base text-accent-foreground! hover:bg-accent/90!"
              >
                Hajó mentése és Tovább a hirdetéshez
              </Button>
            </form>
          </div>
        ) : view === "preview" ? (
          <form onSubmit={handleListingSubmit} className="flex flex-col">
            <ListingDialogHeader boatName={boatDisplayName ?? ""} step={2} onClose={() => handleOpenChange(false)} />

            <div className="flex flex-col gap-5 px-5 py-6 sm:px-6">
              <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
                Így fog kinézni a hirdetésed. Állítsd be, melyik képrész látszódjon a kártyán.
              </p>
              <p className="text-sm font-medium text-foreground">Így látják a matrózok a Szabad helyek között:</p>
              <div className="mx-auto w-full max-w-md" aria-hidden="true" inert>
                <BrowseListingRow listing={buildPreviewListing()} preview />
              </div>

              {boatImageUrl ? (
                <div className="flex flex-col gap-2">
                  <Label>Kiemelt képrész</Label>
                  <ListingImageFocusPicker src={boatImageUrl} focus={listingFocus} onChange={setListingFocus} />
                  <p className="text-xs text-muted-foreground">
                    Kattints vagy húzd a képen arra, amit a kártyán, a hirdetés oldalán és a megosztott képen mindenképp látni kell.
                  </p>
                </div>
              ) : null}
              {listingErrors.submit ? <p className="text-sm text-destructive" role="alert">{listingErrors.submit}</p> : null}
            </div>

            <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t border-border bg-popover px-5 py-3 sm:flex-row sm:justify-between sm:px-6">
              <Button type="button" variant="outline" className="h-11" onClick={() => setView("listing")}>
                Vissza a szerkesztéshez
              </Button>
              <Button type="submit" className="h-11 bg-brand px-5 text-base text-white hover:bg-brand/90" disabled={isListingSaving}>
                {isListingSaving ? "Hirdetés mentése..." : "Hirdetés közzététele"}
              </Button>
            </div>
          </form>
        ) : (
          <form noValidate onSubmit={handleListingSubmit} className="flex flex-col">
            <ListingDialogHeader boatName={boatDisplayName ?? ""} step={1} onClose={() => handleOpenChange(false)} />

            <div className="flex flex-col gap-8 px-5 py-6 sm:px-6">
              <section aria-labelledby="listing-section-when" className="flex flex-col gap-3.5">
                <ListingSectionTitle id="listing-section-when" number={1}>
                  Mire keresel?
                </ListingSectionTitle>

                {isEventPrefilledListing ? (
                  <>
                    <div className="flex flex-wrap items-center gap-3.5 rounded-xl bg-secondary/60 p-3.5">
                      <div className="flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-card leading-tight">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                          {formatShortMonth(listingStartDate)}
                        </span>
                        <span className="text-xl font-bold text-brand-ink">{formatDayOfMonth(listingStartDate)}</span>
                      </div>
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="truncate text-base font-bold text-foreground">{listingTitle}</p>
                        <p className="text-sm text-muted-foreground">
                          {[listingDateText(listingStartDate, !listingOneDay && listingEndDate ? listingEndDate : null), listingLocation].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground">A név, a nap és a helyszín az eseményből jön. Ha ott módosítod, a hirdetésen is átíródik.</p>
                    {listingEventError ? <p className="text-sm text-destructive" role="alert">{listingEventError}</p> : null}
                  </>
                ) : (
                  <>
                    <div className="flex gap-1 rounded-xl bg-secondary p-1" role="radiogroup" aria-label="Időtartam">
                      {listingCommitmentOptions.map((option) => {
                        const active = listingCommitment === option.value
                        const disabled = isEventPrefilledListing && option.value === "szezon"
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={disabled}
                            onClick={() => {
                              setListingCommitment(option.value)
                              // A szezonnak mindig van vége; visszaváltva, ha nincs megadott utolsó nap, újra egynapos.
                              if (option.value === "szezon") setListingOneDay(false)
                              else if (!listingEndDate) setListingOneDay(true)
                              // A dátumok hibaüzenete a másik időtartam szavait használná.
                              setListingErrors((prev) => ({ ...prev, startDate: undefined, endDate: undefined }))
                            }}
                            className={`h-10 min-w-0 flex-1 rounded-lg text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-[15px] ${
                              active ? "bg-card text-brand-ink shadow-sm" : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {option.label}
                          </button>
                        )
                      })}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="listing-title">Cím</Label>
                      <Input
                        id="listing-title"
                        type="text"
                        value={listingTitle}
                        onChange={(e) => {
                          setListingTitle(e.target.value)
                          if (listingErrors.title) setListingErrors((prev) => ({ ...prev, title: undefined }))
                        }}
                        placeholder="Pl. Kékszalag 2027"
                        className="h-11"
                        aria-invalid={!!listingErrors.title}
                      />
                      {listingErrors.title ? <p className="text-sm text-destructive" role="alert">{listingErrors.title}</p> : null}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="listing-location">Helyszín</Label>
                      <PlaceInput
                        id="listing-location"
                        value={listingLocation}
                        onValueChange={(next) => {
                          setListingLocation(next)
                          if (listingErrors.location) setListingErrors((prev) => ({ ...prev, location: undefined }))
                        }}
                        placeholder="Pl. Balatonfüred"
                        invalid={!!listingErrors.location}
                      />
                      {listingErrors.location ? <p className="text-sm text-destructive" role="alert">{listingErrors.location}</p> : null}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="listing-start-date">{listingCommitment === "szezon" ? "Szezon kezdete" : "Kezdő nap"}</Label>
                        <DatePicker
                          id="listing-start-date"
                          min={getTomorrowDateInputValue()}
                          value={listingStartDate}
                          onChange={(value) => {
                            setListingStartDate(value)
                            if (listingErrors.startDate) setListingErrors((prev) => ({ ...prev, startDate: undefined }))
                          }}
                          aria-invalid={!!listingErrors.startDate}
                        />
                        {listingErrors.startDate ? <p className="text-sm text-destructive" role="alert">{listingErrors.startDate}</p> : null}
                        {listingCommitment === "egy-verseny" ? (
                          <label htmlFor="listing-multi-day" className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
                            <input
                              id="listing-multi-day"
                              type="checkbox"
                              checked={!listingOneDay}
                              onChange={(e) => {
                                setListingOneDay(!e.target.checked)
                                if (!e.target.checked) {
                                  setListingEndDate("")
                                  setListingErrors((prev) => ({ ...prev, endDate: undefined }))
                                }
                              }}
                              className="h-4 w-4 rounded border-border accent-accent"
                            />
                            Többnapos esemény
                          </label>
                        ) : null}
                      </div>

                      {/* Telefonon a kezdő nap és a jelölő alatt, gépen a kezdő nap mellett. */}
                      {listingOneDay ? null : (
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="listing-end-date">{listingCommitment === "szezon" ? "Szezon vége" : "Utolsó nap"}</Label>
                          <DatePicker
                            id="listing-end-date"
                            min={listingStartDate > getTomorrowDateInputValue() ? listingStartDate : getTomorrowDateInputValue()}
                            value={listingEndDate}
                            onChange={(value) => {
                              setListingEndDate(value)
                              if (listingErrors.endDate) setListingErrors((prev) => ({ ...prev, endDate: undefined }))
                            }}
                            aria-invalid={!!listingErrors.endDate}
                          />
                          {listingErrors.endDate ? <p className="text-sm text-destructive" role="alert">{listingErrors.endDate}</p> : null}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>

              <section aria-labelledby="listing-section-who" className="flex flex-col gap-3.5">
                <ListingSectionTitle id="listing-section-who" number={2}>
                  Kit keresel?
                </ListingSectionTitle>

                <div className="flex gap-1 rounded-xl bg-secondary p-1" role="radiogroup" aria-label="Kit keresel?">
                  {listingModeOptions.map((option) => {
                    const active = listingMode === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setListingMode(option.value)
                          if (listingErrors.post) setListingErrors((prev) => ({ ...prev, post: undefined }))
                        }}
                        className={`h-10 min-w-0 flex-1 rounded-lg text-sm font-semibold transition-colors sm:text-[15px] ${
                          active ? "bg-card text-brand-ink shadow-sm" : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {option.title}
                      </button>
                    )
                  })}
                </div>

                {listingMode === "segito" ? (
                  <p className="text-sm text-muted-foreground">
                    Bárkit szívesen látsz, a fedélzeten megtanítod. A hirdetésen „Segítő legénység” szerepel.
                  </p>
                ) : (
                  <RolePicker
                    withTerms
                    value={listingPosts}
                    invalid={Boolean(listingErrors.post)}
                    onChange={(next) => {
                      setListingPosts(next)
                      if (listingErrors.post) setListingErrors((prev) => ({ ...prev, post: undefined }))
                    }}
                  />
                )}

                {listingErrors.post ? (
                  <p className="text-sm text-destructive" role="alert">
                    {listingErrors.post}
                  </p>
                ) : null}

                <div className="flex flex-col divide-y divide-border rounded-xl bg-secondary/60">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2">
                    <p id="listing-crew-needed" className="text-sm font-semibold text-foreground">Hány főt keresel?</p>
                    <CrewCountStepper value={listingCrewNeeded} onChange={setListingCrewNeeded} labelledBy="listing-crew-needed" />
                  </div>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 py-2">
                    <input
                      type="checkbox"
                      checked={listingBeginnerFriendly}
                      onChange={(e) => setListingBeginnerFriendly(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-accent"
                    />
                    <span className="text-sm text-foreground">
                      <span className="font-medium">Kezdőket is szívesen látok</span>
                      <span className="text-muted-foreground"> · „Kezdőbarát” jelölést kap</span>
                    </span>
                  </label>
                </div>
              </section>

              <section aria-labelledby="listing-section-details" className="flex flex-col gap-3.5">
                <ListingSectionTitle id="listing-section-details" number={3} hint="nem kötelező">
                  Részletek
                </ListingSectionTitle>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="listing-note">Üzenet a jelentkezőknek</Label>
                  <textarea
                    id="listing-note"
                    value={listingNote}
                    onChange={(e) => setListingNote(e.target.value)}
                    maxLength={MAX_NOTE_LENGTH}
                    rows={2}
                    placeholder="Pl. összeszokott csapat vagyunk, indulás péntek este."
                    className="min-h-[68px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                  <p className="text-right text-xs text-muted-foreground">{listingNote.length} / {MAX_NOTE_LENGTH}</p>
                </div>
              </section>
              {listingErrors.submit ? <p className="text-sm text-destructive" role="alert">{listingErrors.submit}</p> : null}
            </div>

            <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-border bg-popover px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="min-w-0 text-sm text-muted-foreground">
                <span className="font-bold text-foreground">{listingCrewNeeded} fő</span>
                {listingPositions.length > 0 ? ` · ${listingPositions.map((post) => crewRoleLabel(post).toLowerCase()).join(", ")}` : ""}
                {listingBeginnerFriendly ? " · kezdőbarát" : ""}
              </p>
              <div className="flex shrink-0 gap-2">
                <Button type="button" variant="outline" className="h-11 flex-1 sm:flex-none" onClick={() => handleOpenChange(false)}>
                  Mégse
                </Button>
                <Button type="submit" className="h-11 flex-[2] bg-brand px-5 text-base text-white hover:bg-brand/90 sm:flex-none" disabled={isListingSaving}>
                  Tovább az előnézethez
                </Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
    </>
  )
}

function ListingDialogHeader({ boatName, step, onClose }: { boatName: string; step: 1 | 2; onClose: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-popover px-5 py-4 sm:px-6">
      <DialogHeader className="min-w-0 gap-0.5">
        <DialogTitle className="text-xl font-bold tracking-tight text-foreground">Hirdetés feladása</DialogTitle>
        <DialogDescription className="text-sm">
          {boatName ? `${boatName} · ` : ""}
          <span className={step === 1 ? "font-semibold text-brand-ink" : undefined}>1. Adatok</span>
          <span aria-hidden="true"> → </span>
          <span className={step === 2 ? "font-semibold text-brand-ink" : undefined}>2. Előnézet</span>
        </DialogDescription>
      </DialogHeader>
      <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Bezárás" onClick={onClose}>
        <X className="h-5 w-5" aria-hidden="true" />
      </Button>
    </div>
  )
}

function ListingSectionTitle({
  id,
  number,
  hint,
  children,
}: {
  id: string
  number: number
  hint?: string
  children: React.ReactNode
}) {
  return (
    <h3 id={id} className="flex items-center gap-2.5 text-base font-bold text-foreground">
      <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-ink">
        {number}
      </span>
      {children}
      {hint ? <span className="text-sm font-medium text-muted-foreground">{hint}</span> : null}
    </h3>
  )
}
