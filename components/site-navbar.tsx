"use client"

import Link from "next/link"
import Image from "next/image"
import { useEffect, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Search, House, LogIn, LogOut, ChevronDown, MessageSquare, Sailboat, ShieldCheck, User as UserIcon, Users } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { MobileTabBar, type MobileTab } from "@/components/mobile-tab-bar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AuthGateModal } from "@/components/auth-gate-modal"
import { PendingListingAlert } from "@/components/listing-alerts/pending-alert"
import { NotificationsMenu } from "@/components/notifications-menu"
import { stepBackToBrowse } from "@/components/listing/browse-memory"
import { useSwipeToClose } from "@/components/use-swipe-to-close"
import { useCrewData } from "@/components/crew/crew-data"
import { NEW_BOAT_HREF } from "@/components/crew/own-boat-card"
import { APP_REFRESH_STARTED_EVENT } from "@/lib/native-app"
import { supabase } from "@/lib/supabase"
import { isTestMode } from "@/lib/test-mode"
import { clearHungarianValidationMessage, setHungarianValidationMessage } from "@/lib/hungarian-form-validation"

type UserProfile = {
  full_name: string
  avatar_url: string | null
}

// shortLabel: telefonon az alsó sávban, ahol öt gomb osztozik a képernyő szélességén.
type NavLink = { href: string; label: string; shortLabel?: string; badge?: number }

function getInitials(fullName: string) {
  return fullName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

// Magyar névsorrend: a keresztnév az utolsó tag.
function getFirstName(fullName: string) {
  const parts = fullName.trim().split(/\s+/)
  return parts[parts.length - 1] ?? fullName
}

function isActivePath(pathname: string, href: string) {
  // Egy hirdetés oldala is a Szabad helyekhez tartozik.
  if (href === "/bongeszes" && pathname.startsWith("/hirdetes/")) return true
  return href === "/" ? pathname === "/" : pathname.startsWith(href)
}

function ProfileAvatar({ profile, className }: { profile: UserProfile; className: string }) {
  if (profile.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element -- külső profilkép kis méretben, a next/image-hez tárhelylista kellene
    return <img src={profile.avatar_url} alt="" className={`${className} rounded-full object-cover`} />
  }
  return (
    <span className={`${className} flex items-center justify-center rounded-full bg-brand font-semibold text-white`}>
      {getInitials(profile.full_name)}
    </span>
  )
}

function NavBadge({ count }: { count?: number }) {
  if (!count) return null
  return (
    <span className="min-w-[18px] rounded-full bg-brand-orange px-1.5 text-center text-[11px] font-bold leading-[18px] text-brand-orange-foreground">
      {count}
      <span className="sr-only"> válaszra vár</span>
    </span>
  )
}

export function SiteNavbar() {
  const router = useRouter()
  const pathname = usePathname()
  const [authOpen, setAuthOpen] = useState(false)
  const [authView, setAuthView] = useState<"login" | "register">("login")
  const { user, status: authStatus } = useAuth()
  const userId = user?.id ?? null
  // A betöltött adatot a felhasználóhoz kötjük, így kijelentkezéskor vagy fiókváltáskor
  // a régi felhasználó adatai külön nullázás nélkül sem jelennek meg.
  const [adminState, setAdminState] = useState<{ userId: string; isAdmin: boolean } | null>(null)
  const [profileState, setProfileState] = useState<{ userId: string; profile: UserProfile } | null>(null)
  // name: null, ha a felhasználónak nincs saját hajója. Kapitány az, akinek van.
  const [boatState, setBoatState] = useState<{ userId: string; id: string | null; name: string | null } | null>(null)
  const isAdmin = adminState?.userId === userId && adminState.isAdmin
  const profile = profileState?.userId === userId ? profileState.profile : null
  const boat = boatState?.userId === userId ? boatState : null
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const menuSheetRef = useSwipeToClose(() => setMenuOpen(false))
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [feedbackText, setFeedbackText] = useState("")
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false)
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null)

  const feedbackLabel = isTestMode ? "Teszt visszajelzés" : "Visszajelzés"
  const isCaptain = Boolean(boat?.name)
  // "Csapataim": a kapitánynak mindig (a saját csapata csak olvasható módban), a matróznak, ha
  // legalább egy csapat tagja. A számláló a más hajókon válaszra váró eseményeké.
  const crew = useCrewData(userId, pathname)
  const showTeams = isCaptain || (crew.status === "ready" && crew.teams.length > 0)
  const awaitingCount = crew.events.filter((event) => event.answer === "open").length
  const navLinks: NavLink[] = [
    { href: "/", label: "Kezdőlap" },
    ...(isCaptain ? [{ href: "/kapitany-dashboard", label: "Hajóm" }] : []),
    ...(showTeams ? [{ href: "/csapataim", label: "Csapataim", badge: awaitingCount }] : []),
    { href: "/bongeszes", label: "Szabad helyek", shortLabel: "Helyek" },
  ]

  // Telefonon az alsó sáv, szerepenként fix gombszámmal: kijelentkezve 3, matróz 4, kapitány 5. Itt a Csapataim a
  // csapat nélküli matróznak is látszik (üresen magyarázat van rajta), gépen csak akkor, ha van csapat.
  const mobileTabsReady = authStatus === "ready" && (!user || boat !== null)
  const profileOpenOrActive = menuOpen || pathname.startsWith("/profil")
  const mobileTabs: MobileTab[] = (() => {
    const home: MobileTab = { key: "home", label: "Kezdőlap", icon: House, href: "/", active: pathname === "/" }
    const browse: MobileTab = {
      key: "browse",
      label: "Szabad helyek",
      shortLabel: isCaptain ? "Helyek" : undefined,
      // A 360 px-es telefonon a négy gombnak a „Szabad helyek” sem fér ki.
      narrowLabel: isCaptain ? undefined : "Helyek",
      icon: Search,
      href: "/bongeszes",
      active: isActivePath(pathname, "/bongeszes"),
      onClick: (event) => openNavLink(event as ReactMouseEvent<HTMLAnchorElement>, "/bongeszes"),
    }
    if (!user) {
      return [home, browse, { key: "login", label: "Belépés", icon: LogIn, accent: true, onClick: () => openAuth("login") }]
    }
    const teams: MobileTab = { key: "teams", label: "Csapataim", icon: Users, href: "/csapataim", active: isActivePath(pathname, "/csapataim"), badge: awaitingCount }
    // A menü csak betöltött profillal rajzolódik ki; amíg a profil nincs meg, a gomb a profiloldalra visz.
    const me: MobileTab = profile
      ? {
          key: "profile",
          label: "Profilom",
          avatar: <ProfileAvatar profile={profile} className="h-6 w-6 text-[10px]" />,
          active: profileOpenOrActive,
          popup: { open: menuOpen },
          onClick: () => setMenuOpen((prev) => !prev),
        }
      : { key: "profile", label: "Profilom", icon: UserIcon, href: "/profil", active: profileOpenOrActive }
    return isCaptain
      ? [home, { key: "boat", label: "Hajóm", icon: Sailboat, href: "/kapitany-dashboard", active: isActivePath(pathname, "/kapitany-dashboard") }, teams, browse, me]
      : [home, browse, teams, me]
  })()

  // A listáról nyitott hirdetés oldaláról a Szabad helyek menüpont is visszalép, így a lista ott folytatódik, ahol
  // abbahagyta (görgetés, szűrők). Máskor a menüpont a lista elejére visz.
  function openNavLink(event: ReactMouseEvent<HTMLAnchorElement>, href: string) {
    if (href === "/bongeszes" && pathname.startsWith("/hirdetes/")) stepBackToBrowse(event, () => router.back())
  }

  async function signOut() {
    setMenuOpen(false)
    try {
      await supabase.auth.signOut()
    } catch {
      // Hálózati hiba esetén is kijelentkeztetjük a felhasználót
    }
    router.push("/")
  }

  function openAuth(view: "login" | "register") {
    setAuthView(view)
    setAuthOpen(true)
  }

  async function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = feedbackText.trim()

    if (message.length < 3) {
      setFeedbackNotice("Minimum 3 karaktert adj meg.")
      return
    }

    if (message.length > 1000) {
      setFeedbackNotice("Maximum 1000 karakter küldhető.")
      return
    }

    setFeedbackSubmitting(true)
    setFeedbackNotice(null)

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ message, pagePath: pathname }),
      })

      const payload = await response.json().catch(() => ({}))

      if (!response.ok) {
        setFeedbackNotice(payload.error ?? "Nem sikerült elküldeni az észrevételt.")
        return
      }

      setFeedbackText("")
      setFeedbackNotice("Köszönjük, rögzítettük az észrevételt.")
    } catch {
      setFeedbackNotice("Hálózati hiba történt. Próbáld újra.")
    } finally {
      setFeedbackSubmitting(false)
    }
  }

  useEffect(() => {
    if (!userId) return

    let active = true

    const fetchProfile = async () => {
      const { data: adminAccess, error: adminError } = await supabase.rpc("is_admin")
      if (!active) return

      if (adminError) {
        console.error("Admin jogosultság lekérdezési hiba:", adminError)
      }
      setAdminState({ userId, isAdmin: !adminError && adminAccess === true })

      const { data, error } = await supabase
        .from("users")
        .select("full_name, avatar_url")
        .eq("id", userId)
        .maybeSingle()
      if (!active) return

      if (error) {
        console.error("Profil lekérdezési hiba:", error)
        setProfileState(null)
        return
      }

      if (!data) {
        // A felhasználó létrehozása még folyamatban lehet.
        return
      }

      setProfileState({ userId, profile: data })
    }

    void fetchProfile()
    const handleProfileUpdated = () => {
      void fetchProfile()
    }
    window.addEventListener("profile-updated", handleProfileUpdated)
    // Lehúzásos frissítés a telefonos alkalmazásban (lib/native-app.ts).
    window.addEventListener(APP_REFRESH_STARTED_EVENT, handleProfileUpdated)

    return () => {
      active = false
      window.removeEventListener("profile-updated", handleProfileUpdated)
      window.removeEventListener(APP_REFRESH_STARTED_EVENT, handleProfileUpdated)
    }
  }, [userId])

  // A fejléc oldalváltáskor nem töltődik újra: hajófelvétel után is frissüljön a "Hajóm" menüpont és a csengő.
  useEffect(() => {
    if (!userId) return
    let active = true
    // Több hajónál a maybeSingle hibát adna; a kezdőlaphoz hasonlóan a legelsőt vesszük.
    const fetchBoat = () => supabase
      .from("boats")
      .select("id, name")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(1)
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          console.error("Hajó lekérdezési hiba a fejlécben:", error)
          return
        }
        const ownBoat = data?.[0]
        setBoatState(ownBoat?.id ? { userId, id: String(ownBoat.id), name: ownBoat.name ?? "Hajó" } : { userId, id: null, name: null })
      })
    void fetchBoat()
    // A kapitányi pulton felvett első hajó után (skipper-dashboard: boats-updated).
    const handleBoatsUpdated = () => void fetchBoat()
    window.addEventListener("boats-updated", handleBoatsUpdated)
    window.addEventListener(APP_REFRESH_STARTED_EVENT, handleBoatsUpdated)
    return () => {
      active = false
      window.removeEventListener("boats-updated", handleBoatsUpdated)
      window.removeEventListener(APP_REFRESH_STARTED_EVENT, handleBoatsUpdated)
    }
  }, [userId, pathname])

  useEffect(() => {
    if (!menuOpen) return

    function handlePointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false)
    }

    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("keydown", handleEscape)
    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("keydown", handleEscape)
    }
  }, [menuOpen])

  const menuItemClass =
    "flex h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-base font-medium text-foreground transition-colors hover:bg-muted sm:h-11 sm:text-[15px]"

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-15 max-w-6xl items-center gap-2 px-4 sm:h-17 sm:gap-7 sm:px-6">
          <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2.5">
            <span className="relative h-9 w-9 overflow-hidden rounded-lg">
              <Image src="/logo-mark.svg" alt="" fill className="object-cover" sizes="36px" />
            </span>
            <span className="text-[17px] font-bold tracking-tight text-foreground">Matrózkereső</span>
          </Link>

          <nav aria-label="Fő navigáció" className="hidden h-full items-stretch gap-0.5 sm:flex">
            {navLinks.map((link) => {
              const active = isActivePath(pathname, link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={(event) => openNavLink(event, link.href)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-1.5 border-b-[3px] px-3.5 pt-[3px] text-[15px] font-semibold transition-colors ${
                    active ? "border-brand text-brand-ink" : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {link.label}
                  <NavBadge count={link.badge} />
                </Link>
              )
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {isTestMode && (
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="hidden h-10 items-center gap-2 rounded-full border border-dashed border-border px-3.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                {feedbackLabel}
              </button>
            )}

            {user && profile ? (
              <>
                {/* Mindenkinek van csengő: a kapitány a saját hajója körüli, a legénység a csapatai és jelentkezései körüli híreket kapja. */}
                {userId ? (
                  <NotificationsMenu userId={userId} boatId={isCaptain && boat?.id ? boat.id : null} crewHref={isCaptain ? "/vitorlazasaim" : "/"} />
                ) : null}

                <div className="relative" ref={menuRef}>
                  {/* Telefonon a Profilom az alsó sávban van, ugyanezt a menüt nyitja (a lap lent, az alsó sáv fölött). */}
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    aria-label="Profil menü"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="hidden h-11 items-center gap-2 rounded-full border border-border bg-card p-0.5 transition-colors hover:border-brand/40 sm:flex sm:pr-2.5"
                  >
                    <ProfileAvatar profile={profile} className="h-9 w-9 text-sm" />
                    <span className="hidden max-w-32 truncate text-[15px] font-semibold text-foreground sm:block">
                      {getFirstName(profile.full_name)}
                    </span>
                    <ChevronDown
                      className={`hidden h-4 w-4 text-muted-foreground transition-transform sm:block ${menuOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>

                  {menuOpen && (
                    <>
                      {/* Telefonon alulról nyíló lap: a sötét háttérre koppintva vagy lefelé húzva bezárul. A háttér a
                          menü dobozán belül van, ezért a kinti kattintást figyelő kód nem zárná be; saját kattintása kell. */}
                      <div className="fixed inset-0 z-40 touch-none bg-black/40 sm:hidden" aria-hidden="true" onClick={() => setMenuOpen(false)} />
                      <div
                        ref={menuSheetRef}
                        role="menu"
                        aria-label="Profil menü"
                        className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border border-border bg-popover p-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl max-sm:touch-none sm:absolute sm:inset-x-auto sm:right-0 sm:bottom-auto sm:top-full sm:mt-2 sm:w-72 sm:rounded-2xl sm:p-2"
                      >
                        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
                        <div className="flex items-center gap-3 px-3 pt-1 pb-3">
                          <ProfileAvatar profile={profile} className="h-11 w-11 shrink-0 text-[15px]" />
                          <div className="min-w-0">
                            <p className="truncate text-base font-bold text-foreground">{profile.full_name}</p>
                            {isCaptain ? (
                              <p className="truncate text-sm text-muted-foreground">Kapitány · {boat?.name}</p>
                            ) : null}
                          </div>
                        </div>
                        <div className="mx-1 mb-1.5 h-px bg-border" />
                        <Link href="/profil" role="menuitem" className={menuItemClass} onClick={() => setMenuOpen(false)}>
                          <UserIcon className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
                          Profilom
                        </Link>
                        {boat && !isCaptain ? (
                          <Link href={NEW_BOAT_HREF} role="menuitem" className={menuItemClass} onClick={() => setMenuOpen(false)}>
                            <Sailboat className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
                            Saját hajóm van – felveszem
                          </Link>
                        ) : null}
                        {/* A teszten nagyobb képernyőn külön gomb is van hozzá a fejlécben. */}
                        <button
                          type="button"
                          role="menuitem"
                          className={`${menuItemClass} ${isTestMode ? "sm:hidden" : ""}`}
                          onClick={() => {
                            setMenuOpen(false)
                            setFeedbackNotice(null)
                            setFeedbackOpen(true)
                          }}
                        >
                          <MessageSquare className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
                          {feedbackLabel}
                        </button>
                        {isAdmin && (
                          <Link href="/admin" role="menuitem" className={menuItemClass} onClick={() => setMenuOpen(false)}>
                            <ShieldCheck className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
                            Admin felület
                          </Link>
                        )}
                        <div className="mx-1 my-1.5 h-px bg-border" />
                        <button type="button" role="menuitem" className={menuItemClass} onClick={signOut}>
                          <LogOut className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" />
                          Kijelentkezés
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : user ? null : (
              <>
                <Button type="button" variant="ghost" className="hidden h-11 px-4 text-[15px] font-semibold text-brand-ink sm:inline-flex" onClick={() => openAuth("login")}>
                  Bejelentkezés
                </Button>
                <Button type="button" className="hidden h-11 bg-brand px-4.5 text-[15px] font-bold text-white hover:bg-brand/90 sm:inline-flex" onClick={() => openAuth("register")}>
                  Regisztráció
                </Button>
              </>
            )}
          </div>
        </div>

      </header>

      <MobileTabBar tabs={mobileTabs} ready={mobileTabsReady} />

      {(isTestMode || userId) && (
        <Dialog open={feedbackOpen} onOpenChange={setFeedbackOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{feedbackLabel}</DialogTitle>
              <DialogDescription>
                Mi nem működik, mi furcsa, vagy mi hiányzik? Ha kell, e-mailben válaszolunk. A válasz vázlatát mesterséges
                intelligencia segít megírni, de elküldés előtt mi nézzük át.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={submitFeedback}
              onInvalidCapture={setHungarianValidationMessage}
              onInputCapture={clearHungarianValidationMessage}
              className="flex flex-col gap-3"
            >
              <textarea
                value={feedbackText}
                onChange={(event) => setFeedbackText(event.target.value)}
                aria-label={feedbackLabel}
                maxLength={1000}
                rows={4}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
              {feedbackNotice && (
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {feedbackNotice}
                </p>
              )}
              <Button type="submit" className="h-11 bg-brand text-white hover:bg-brand/90" disabled={feedbackSubmitting}>
                {feedbackSubmitting ? "Küldés..." : "Beküldés"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <AuthGateModal open={authOpen} onOpenChange={setAuthOpen} initialView={authView} />
      <PendingListingAlert />
    </>
  )
}
