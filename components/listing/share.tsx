"use client"

import { useEffect, useState } from "react"
import { Check, Share2 } from "lucide-react"
import { primaryButton, secondaryButton } from "@/components/crew/crew-ui"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { SheetClose } from "@/components/listing/sheet"

// A hirdetés linkjének megosztása. Telefonon a készülék saját megosztója nyílik (Messenger, WhatsApp, Facebook…), gépen a
// link másolása a kényelmes.

export type SharedListing = { path: string; shareTitle: string }

export function canShareNatively() {
  return typeof navigator !== "undefined" && typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches
}

export async function copyLink(path: string) {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${path}`)
    return true
  } catch (error) {
    console.error("A link másolási hibája:", error)
    return false
  }
}

// Igaz, ha a megosztó megnyílt; a bezárása nem hiba.
export async function shareNatively({ path, shareTitle }: SharedListing) {
  try {
    await navigator.share({ title: shareTitle, text: shareTitle, url: `${window.location.origin}${path}` })
    return true
  } catch (error) {
    return error instanceof DOMException && error.name === "AbortError"
  }
}

function useCopied() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")
  useEffect(() => {
    if (state === "idle") return
    const timer = window.setTimeout(() => setState("idle"), state === "copied" ? 2500 : 6000)
    return () => window.clearTimeout(timer)
  }, [state])
  return { state, copy: async (path: string) => setState((await copyLink(path)) ? "copied" : "failed") }
}

// Másolás gomb a saját visszajelzésével.
export function CopyLinkButton({ path, className = "" }: { path: string; className?: string }) {
  const { state, copy } = useCopied()
  return (
    <button type="button" onClick={() => void copy(path)} className={`${secondaryButton} text-brand-ink! ${className}`}>
      <span role="status">{state === "copied" ? "Link másolva" : state === "failed" ? "Nem sikerült másolni" : "Link másolása"}</span>
    </button>
  )
}

// Megosztás gomb: ahol nincs saját megosztó, ott másol.
export function ShareButton({ listing, primary = false, className = "" }: { listing: SharedListing; primary?: boolean; className?: string }) {
  const { state, copy } = useCopied()
  async function share() {
    if (canShareNatively() && (await shareNatively(listing))) return
    await copy(listing.path)
  }
  return (
    <button type="button" onClick={() => void share()} className={`${primary ? primaryButton : `${secondaryButton} text-brand-ink!`} ${className}`}>
      <Share2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span role="status">{state === "copied" ? "Link másolva" : state === "failed" ? "Nem sikerült" : "Megosztás"}</span>
    </button>
  )
}

// Így néz ki a link egy csoportban; a kép ugyanaz, amit a Facebook és a WhatsApp is megkap.
function SharePreview({ listing }: { listing: SharedListing }) {
  const host = typeof window === "undefined" ? "" : window.location.host.replace(/^www\./, "")
  return (
    <a href={listing.path} target="_blank" rel="noopener" className="block overflow-hidden rounded-2xl border border-border transition-colors hover:border-brand/40">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${listing.path}/kep`} alt={listing.shareTitle} width={1200} height={630} className="aspect-[1200/630] h-auto w-full bg-brand text-white" />
      <span className="block break-all px-3.5 py-2.5 text-sm text-muted-foreground">{host}{listing.path}</span>
    </a>
  )
}

// published: közvetlenül a közzététel után; különben a Hirdetések fül Megosztás gombja nyitja meg.
export function ShareContent({ listing, published = false }: { listing: SharedListing; published?: boolean }) {
  return (
    <div className="flex flex-col gap-4.5 px-5 pb-7 pt-4 sm:pb-6">
      <SheetClose className="-mb-9 -mr-2.5 self-end" />
      <div className="flex flex-col items-center gap-2.5 text-center">
        {published ? (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success-ink">
            <Check className="h-7 w-7" aria-hidden="true" />
          </span>
        ) : null}
        <DialogTitle className="px-8 text-2xl font-bold leading-tight tracking-tight">{published ? "Kint van a hirdetésed" : "Hirdetés megosztása"}</DialogTitle>
        <DialogDescription className="max-w-[320px] text-base leading-normal text-foreground/80">
          Tedd ki egy vitorlás csoportba, vagy küldd el annak, akit érdekelhet. Belépés nélkül is megnyitható.
        </DialogDescription>
      </div>
      <SharePreview listing={listing} />
      <ShareActions listing={listing} />
      {published ? <p className="text-center text-sm text-muted-foreground">A Hirdetések fülön később is megoszthatod és szerkesztheted.</p> : null}
    </div>
  )
}

function ShareActions({ listing }: { listing: SharedListing }) {
  if (!canShareNatively()) return <CopyLinkButton path={listing.path} className="h-13! w-full text-base" />
  return (
    <div className="grid grid-cols-2 gap-2">
      <ShareButton listing={listing} primary className="h-13! px-2! text-base" />
      <CopyLinkButton path={listing.path} className="h-13! px-2! text-base" />
    </div>
  )
}

export function ShareListingDialog({ listing, onClose }: { listing: SharedListing; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent sheet showCloseButton={false} className="gap-0 p-0 sm:max-w-md">
        <ShareContent listing={listing} />
      </DialogContent>
    </Dialog>
  )
}
