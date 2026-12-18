"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Check, ChevronLeft } from "lucide-react"
import { AuthGateModal } from "@/components/auth-gate-modal"
import { primaryButton, secondaryButton } from "@/components/crew/crew-ui"
import { ApplyDialog } from "@/components/listing/apply-dialog"
import { markIfOpenedFromBrowse, stepBackToBrowse } from "@/components/listing/browse-memory"
import { LevelChip, ListingFacts, OtherListings, Steps, WantedRoles } from "@/components/listing/listing-parts"
import { ReportDialog } from "@/components/listing/report-dialog"
import { UserSafetyDialog } from "@/components/user-safety/user-safety-dialog"
import { CopyLinkButton, ShareButton } from "@/components/listing/share"
import { useListingViewer, type Viewer } from "@/components/listing/use-listing-viewer"
import { capitalizeFirst } from "@/lib/event-format"
import { commitmentLabel, formatListingDays, listingShareTitle, type ListingState } from "@/lib/listing"
import type { ListingSummary, PublicListing } from "@/lib/listing-data"
import { BoatPlaceholder } from "@/components/boat-placeholder"

// Egy hirdetés nyilvános oldala. A tartalma a szerveren készül el, így a keresők és a megosztások is látják; hogy a
// néző jelentkezett-e már, vagy ő-e a kapitány, azt a böngésző tudja.

const bigButton = "h-13! text-[17px]! font-bold!"
const OTHERS_SHOWN = 3

type Auth = { view: "login" | "register"; application: { listingId: string; message: string | null } | null }

export function ListingView({ listing, others }: { listing: PublicListing; others: ListingSummary[] }) {
  const page = useListingViewer(listing, others)
  const { viewer } = page
  // A Szabad helyek kártyájának Jelentkezés gombja (?jelentkezem) rögtön az űrlapot nyitja meg.
  const [applying, setApplying] = useState(useSearchParams().has("jelentkezem"))
  const [reporting, setReporting] = useState(false)
  const [reportingCaptain, setReportingCaptain] = useState(false)
  const [auth, setAuth] = useState<Auth | null>(null)

  // Frissítéskor és a link másolásakor már ne legyen ott.
  useEffect(() => {
    if (window.location.search.includes("jelentkezem")) window.history.replaceState(null, "", window.location.pathname)
    markIfOpenedFromBrowse(window.location.pathname)
  }, [])

  useEffect(() => {
    if (page.justSent) window.scrollTo({ top: 0 })
  }, [page.justSent])

  async function apply(message: string | null) {
    const sent = await page.send(message)
    if (sent) setApplying(false)
    else if (!page.userId) {
      setApplying(false)
      setAuth({ view: "register", application: { listingId: listing.id, message } })
    }
  }

  const canApply = listing.state === "open" && (viewer.kind === "guest" || viewer.kind === "new" || viewer.kind === "loading")
  const open = listing.state === "open" || listing.state === "full"
  const actions = (wide: boolean) => (
    <Actions listing={listing} viewer={viewer} busy={page.busy} error={applying ? null : page.error} wide={wide} onApply={() => setApplying(true)} onWithdraw={() => void page.withdraw()} />
  )
  const report = viewer.kind === "captain" || page.userId === listing.captainId ? null : (
    <div className="flex flex-wrap gap-x-5 self-start">
      <button type="button" onClick={() => (page.userId ? setReporting(true) : setAuth({ view: "login", application: null }))} className="py-2.5 text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground">
        Hirdetés jelentése
      </button>
      <button type="button" onClick={() => (page.userId ? setReportingCaptain(true) : setAuth({ view: "login", application: null }))} className="py-2.5 text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground">
        Kapitány bejelentése vagy letiltása
      </button>
    </div>
  )

  return (
    <div className="flex flex-1 flex-col bg-background lg:bg-secondary/60">
      {page.justSent && viewer.kind === "applied" ? (
        <Sent listing={listing} others={page.others} busy={page.busy} error={page.error} onWithdraw={() => void page.withdraw()} />
      ) : !open ? (
        <Closed listing={listing} viewer={viewer} others={page.others} error={page.error} />
      ) : (
        <>
          <BackToBrowse className="max-w-2xl lg:max-w-6xl lg:px-5 lg:pt-3" />
          <main className="mx-auto w-full max-w-2xl flex-1 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start lg:gap-8 lg:px-6 lg:pt-2 lg:pb-8">
            {/* Gépen a bal oldal egyetlen kártya, benne egymás alatt a kép, a cím, a keresett posztok és a kapitány üzenete;
                így a hosszú üzenet sem bontja szét az oldalt külön oszlopokra. */}
            <article className="flex min-w-0 flex-col gap-5 pb-6 lg:gap-0 lg:overflow-hidden lg:rounded-[20px] lg:border lg:border-border lg:bg-card lg:pb-0">
              <Photo listing={listing} className="h-[210px] sm:h-[280px] lg:h-80">
                <span className="rounded-full bg-brand px-3 py-1.5 text-[13px] font-semibold text-white">{commitmentLabel(listing.commitment, listing.eventType)}</span>
              </Photo>
              <div className="flex flex-col gap-5 px-5 lg:gap-0 lg:px-8 lg:pb-8 lg:pt-7">
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-brand-ink lg:text-[15px]">Szabad hely a fedélzeten</p>
                  <h1 className="text-balance break-words text-[28px] font-bold leading-[1.2] tracking-tight lg:text-[38px] lg:leading-[1.15]">{listing.title}</h1>
                  <p className="text-base text-muted-foreground lg:text-lg">{[listing.boat.name, listing.boat.type].filter(Boolean).join(" · ")}</p>
                </div>

                <div className="rounded-2xl border border-border px-4 py-1 lg:hidden">
                  <ListingFacts listing={listing} />
                </div>

                <section className="flex flex-col gap-2.5 lg:mt-7 lg:gap-3.5 lg:border-t lg:border-border/70 lg:pt-7">
                  <div className="flex items-center justify-between gap-3 lg:justify-start">
                    <h2 className="text-[17px] font-semibold lg:text-[19px]">Kit keresnek?</h2>
                    <LevelChip level={listing.level} />
                  </div>
                  <WantedRoles roles={listing.roles} level={listing.level} />
                </section>

                <section className="flex flex-col gap-2.5 rounded-2xl bg-secondary p-4 lg:mt-7 lg:gap-3.5 lg:rounded-none lg:border-t lg:border-border/70 lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-7">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand font-semibold text-white">{listing.captainName.charAt(0)}</span>
                    <h2 className="min-w-0 break-words text-base font-semibold lg:text-[19px]">{listing.captainName === "A kapitány" ? listing.captainName : `${listing.captainName}, a kapitány`}</h2>
                  </div>
                  {listing.note ? <p className="whitespace-pre-line break-words text-base leading-normal text-foreground/90 lg:max-w-[68ch] lg:text-[17px] lg:leading-relaxed">{listing.note}</p> : null}
                </section>

                <div className="flex flex-col gap-2.5 lg:hidden">
                  <Steps captainName={listing.captainName} />
                  {report}
                </div>
              </div>
            </article>

            <aside aria-label="Jelentkezés" className="sticky top-[calc(6rem+env(safe-area-inset-top))] hidden flex-col gap-4.5 rounded-[20px] border border-border bg-card px-5.5 pb-5 pt-2 lg:flex">
              <ListingFacts listing={listing} />
              {actions(true)}
              <div className="border-t border-border/70 pt-4">
                <Steps captainName={listing.captainName} />
              </div>
              {report}
            </aside>
          </main>

          {/* Telefonon az alsó menüsáv fölött tapad (bottom-inset), máshol a képernyő alján. */}
          <div className="sticky bottom-(--bottom-inset) z-30 border-t border-border bg-background shadow-[0_0.5rem_0_var(--background)] px-4 pb-3 pt-3 sm:pb-5 lg:hidden">
            <div className="mx-auto max-w-2xl">{actions(false)}</div>
          </div>
        </>
      )}

      {applying && canApply ? (
        <ApplyDialog listing={listing} signedIn={viewer.kind !== "guest"} busy={page.busy} error={page.error} onSend={(message) => void apply(message)} onClose={() => setApplying(false)} />
      ) : null}
      {reporting && page.userId ? (
        <ReportDialog listing={{ id: listing.id, title: listing.title, boatName: listing.boat.name }} onClose={() => setReporting(false)} />
      ) : null}
      {reportingCaptain && page.userId ? (
        <UserSafetyDialog
          target={{ userId: listing.captainId, name: listing.captainName, context: "hirdetes", listingId: listing.id }}
          onClose={() => setReportingCaptain(false)}
        />
      ) : null}
      {/* Ha közben egy másik lapon megerősítette a fiókját, és elment a jelentkezése, a belépés ablaka itt már nem kell. */}
      {auth && viewer.kind !== "applied" ? (
        <AuthGateModal
          open
          onOpenChange={(isOpen) => {
            if (isOpen) return
            setAuth(null)
            void page.forgetWaiting()
          }}
          initialView={auth.view}
          application={auth.application}
          returnTo={listing.path}
        />
      ) : null}
    </div>
  )
}

// Vissza a Szabad helyekre. Ha a hirdetés a listáról nyílt, a böngésző előzményeiben lép vissza, így a lista ott
// folytatódik, ahol abbahagyta; linkről érkezve a lista elejére visz. Telefonon a Safari vissza gombja görgetéskor
// elbújik, ezért kell az oldalon is.
function BackToBrowse({ className }: { className: string }) {
  const router = useRouter()
  return (
    <div className={`mx-auto w-full px-3 ${className}`}>
      <Link
        href="/bongeszes"
        onClick={(event) => stepBackToBrowse(event, () => router.back())}
        className="inline-flex h-11 items-center gap-1 rounded-lg pl-1 pr-3 text-[15px] font-semibold text-brand-ink underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-ink"
      >
        <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
        Szabad helyek
      </Link>
    </div>
  )
}

function Photo({ listing, className, children }: { listing: PublicListing; className: string; children: ReactNode }) {
  const { name, imageUrl, focusX, focusY } = listing.boat
  return (
    <div className={`relative w-full shrink-0 overflow-hidden bg-brand-soft ${className}`}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={`${name} vitorlás`} fetchPriority="high" className={`h-full w-full object-cover ${listing.state === "open" || listing.state === "full" ? "" : "grayscale"}`} style={{ objectPosition: `${focusX}% ${focusY}%` }} />
      ) : (
        <BoatPlaceholder />
      )}
      <div className="absolute left-4 top-4">{children}</div>
    </div>
  )
}

const note = "text-[15px] leading-snug"

// Amit a néző tehet: telefonon az oldal aljára tapadó sávban, gépen a jobb oldali kártyán.
function Actions({
  listing,
  viewer,
  busy,
  error,
  wide,
  onApply,
  onWithdraw,
}: {
  listing: PublicListing
  viewer: Viewer
  busy: boolean
  error: string | null
  wide: boolean
  onApply: () => void
  onWithdraw: () => void
}) {
  const shared = { path: listing.path, shareTitle: listingShareTitle(listing) }
  const share = wide ? <CopyLinkButton path={listing.path} className="h-12! w-full text-base!" /> : <ShareButton listing={shared} className="h-13! text-[15px]!" />
  const layout = wide ? "flex flex-col gap-2" : "flex gap-2.5"
  const main = `${primaryButton} ${bigButton} min-w-0 ${wide ? "w-full" : "flex-1"}`
  const alert = error ? <p role="alert" className="mb-2.5 text-sm text-destructive">{error}</p> : null

  if (viewer.kind === "captain") {
    return (
      <div>
        <p className={`${note} mb-2.5 text-muted-foreground`}>Ez a te hirdetésed, így látják mások.</p>
        <div className={layout}>
          <ShareButton listing={shared} primary className={`${bigButton} min-w-0 ${wide ? "w-full" : "flex-1"}`} />
          <Link href={`/kapitany-dashboard?jelentkezok=${encodeURIComponent(listing.id)}`} className={`${secondaryButton} h-13! text-[15px]! text-brand-ink!`}>Kezelés</Link>
        </div>
      </div>
    )
  }

  if (viewer.kind === "member") {
    return (
      <div>
        <p className={`${note} mb-2.5 text-muted-foreground`}>Már tagja vagy ennek a csapatnak. A Csapataim oldalon jelezheted, hogy mész-e.</p>
        <div className={layout}>
          <Link href={`/csapataim?hajo=${encodeURIComponent(listing.boat.id)}`} className={main}>Csapataim</Link>
          {share}
        </div>
      </div>
    )
  }

  if (viewer.kind === "applied") {
    const status = viewer.status
    return (
      <div role="status">
        {alert}
        <p className={`${note} mb-2.5`}>
          <span className="font-semibold">{status === "accepted" ? "Felvettek erre az alkalomra." : status === "rejected" ? "Most nem jött össze." : "Jelentkeztél, elbírálás alatt."}</span>{" "}
          <span className="text-muted-foreground">
            {status === "accepted" ? "A részleteket a kezdőlapodon látod." : status === "rejected" ? "Nézz körül a többi szabad hely között." : "Ha a kapitány dönt, levelet kapsz."}
          </span>
        </p>
        <div className={layout}>
          {status === "pending" ? (
            <button type="button" disabled={busy} onClick={onWithdraw} className={`${secondaryButton} h-13! min-w-0 text-base! text-brand-ink! ${wide ? "w-full" : "flex-1"}`}>{busy ? "Visszavonás..." : "Visszavonom"}</button>
          ) : (
            <Link href={status === "accepted" ? "/" : "/bongeszes"} className={main}>{status === "accepted" ? "Megnézem" : "Szabad helyek"}</Link>
          )}
          {share}
        </div>
      </div>
    )
  }

  if (listing.state === "full") {
    return (
      <div>
        {alert}
        <p className={`${note} mb-2.5 text-muted-foreground`}>Erre a helyre már elég jelentkező van. Ha valaki visszalép, újra lehet jelentkezni.</p>
        <div className={layout}>
          <Link href="/bongeszes" className={main}>Más szabad helyek</Link>
          {share}
        </div>
      </div>
    )
  }

  return (
    <div>
      {alert}
      <div className={layout}>
        <button type="button" disabled={busy} onClick={onApply} className={main}>{busy ? "Küldés..." : "Jelentkezem"}</button>
        {share}
      </div>
    </div>
  )
}

const closedTexts: Record<Exclude<ListingState, "open" | "full">, { chip: string; text: string }> = {
  closed: { chip: "Lezárt hirdetés", text: "Erre a helyre már nem lehet jelentkezni, a kapitány lezárta a hirdetést." },
  past: { chip: "Lejárt hirdetés", text: "Ez az alkalom már elmúlt, ezért nem lehet rá jelentkezni." },
  cancelled: { chip: "Elmarad", text: "Ez az alkalom elmarad, ezért nem lehet rá jelentkezni." },
}

function Closed({ listing, viewer, others, error }: { listing: PublicListing; viewer: Viewer; others: ListingSummary[]; error: string | null }) {
  const { chip, text } = closedTexts[listing.state as keyof typeof closedTexts]
  const accepted = viewer.kind === "applied" && viewer.status === "accepted" && listing.state === "closed"
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col lg:pt-3 lg:pb-8">
      <BackToBrowse className="lg:px-0 lg:pb-2" />
      <Photo listing={listing} className="h-[150px] sm:h-[220px] lg:rounded-t-[20px]">
        <span className="rounded-full bg-[#26323f] px-3 py-1.5 text-[13px] font-semibold text-white">{chip}</span>
      </Photo>
      <div className="flex flex-col gap-5.5 px-5 pb-10 pt-5 lg:rounded-b-[20px] lg:border lg:border-t-0 lg:border-border lg:bg-card lg:pb-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-balance break-words text-[26px] font-bold leading-[1.2] tracking-tight">{listing.title}</h1>
          <p className="text-base text-muted-foreground">{[capitalizeFirst(formatListingDays(listing)), listing.location, listing.boat.name].filter(Boolean).join(" · ")}</p>
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {viewer.kind === "captain" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3.5">
            <p className="min-w-0 flex-[1_1_220px] text-base leading-normal">{listing.state === "closed" ? "Lezártad ezt a hirdetést. Aki megnyitja a linket, más szabad helyeket lát." : text}</p>
            <Link href="/kapitany-dashboard?ful=hirdetesek" className={`${secondaryButton} text-brand-ink!`}>Hirdetéseim</Link>
          </div>
        ) : accepted ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-success-soft px-4 py-3.5 text-success-ink">
            <p className="min-w-0 flex-[1_1_220px] text-base font-medium leading-normal">Téged már felvettek erre az alkalomra. Új jelentkezőt a kapitány már nem vár.</p>
            <Link href="/" className={`${secondaryButton} text-brand-ink!`}>Megnézem</Link>
          </div>
        ) : (
          <p className="rounded-2xl bg-secondary px-4 py-3.5 text-base leading-normal">{text}</p>
        )}
        <OtherListings title="Ők most is keresnek legénységet" listings={others.slice(0, OTHERS_SHOWN)} />
        <Link href="/bongeszes" className={`${primaryButton} ${bigButton}`}>Összes szabad hely</Link>
      </div>
    </main>
  )
}

function Sent({ listing, others, busy, error, onWithdraw }: { listing: PublicListing; others: ListingSummary[]; busy: boolean; error: string | null; onWithdraw: () => void }) {
  return (
    <>
      <BackToBrowse className="max-w-md lg:pt-3" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pb-10 pt-3 lg:pt-6">
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-15 w-15 items-center justify-center rounded-full bg-success-soft text-success-ink">
            <Check className="h-8 w-8" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold leading-tight tracking-tight">Elküldtük a jelentkezésedet</h1>
          <p className="max-w-[310px] text-base leading-normal text-foreground/80">{listing.captainName} dönt róla, és levelet kapsz. Ha felvesz, egyeztetitek a részleteket.</p>
        </div>

        <article className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-3.5">
          <div className="flex items-center gap-3.5">
            <Photo listing={listing} className="h-16 w-[84px]! rounded-lg">{null}</Photo>
            <div className="flex min-w-0 flex-col items-start gap-1">
              <h2 className="max-w-full break-words text-base font-semibold leading-snug">{listing.title}</h2>
              <p className="text-sm text-muted-foreground">{[capitalizeFirst(formatListingDays(listing, true)), listing.boat.name].filter(Boolean).join(" · ")}</p>
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[13px] font-semibold text-brand-ink">Elbírálás alatt</span>
            </div>
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button type="button" disabled={busy} onClick={onWithdraw} className={`${secondaryButton} text-[15px]! text-brand-ink!`}>{busy ? "Visszavonás..." : "Visszavonom a jelentkezést"}</button>
        </article>

        <div className="flex flex-col items-start gap-1">
          <div className="w-full"><OtherListings title="Több helyre is jelentkezhetsz" listings={others.slice(0, OTHERS_SHOWN - 1)} /></div>
          <Link href="/bongeszes" className="inline-flex h-11 items-center text-[15px] font-semibold text-brand-ink underline underline-offset-4">Összes szabad hely</Link>
        </div>
      </main>
    </>
  )
}
