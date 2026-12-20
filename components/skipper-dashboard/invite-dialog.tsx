"use client"

import { useEffect, useState } from "react"
import { Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { authorizedFetch } from "@/components/crew/crew-data"
import { budapestDateKey, formatDay } from "@/lib/event-format"
import type { InviteLinkState } from "@/lib/invite-link"
import { nativeShareAvailable, shareLink } from "@/lib/native-share"
import { hungarianArticle } from "@/lib/notifications"

const MAX_ADDRESSES = 30

// A beírt szövegből a címek, ismétlés nélkül; ami nem cím, azt külön visszaadjuk, hogy javítható legyen.
export function parseAddresses(text: string) {
  const parts = Array.from(new Set(text.split(/[\s,;]+/).map((part) => part.replace(/^<|>$/g, "").toLowerCase()).filter(Boolean)))
  const isAddress = (part: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part) && part.length <= 254
  return { addresses: parts.filter(isAddress), invalid: parts.filter((part) => !isAddress(part)) }
}

async function requestLink(boatId: string, action?: "create" | "disable"): Promise<InviteLinkState> {
  const response = action
    ? await authorizedFetch("/api/boat-team/link", { method: "POST", body: JSON.stringify({ boatId, action }) })
    : await authorizedFetch(`/api/boat-team/link?boatId=${encodeURIComponent(boatId)}`)
  const result = (await response.json().catch(() => ({}))) as InviteLinkState & { error?: string }
  if (!response.ok) throw new Error(result.error || "A meghívó linket most nem sikerült betölteni. Próbáld újra.")
  return result
}

// A csapat meghívása: egy link az egész csapatnak, vagy e-mail egyszerre több címre.
export function InviteDialog({
  boatId,
  boatName,
  activeEmails,
  onInvited,
  onClose,
}: {
  boatId: string
  boatName: string
  // A csapattagok címei (kisbetűvel): nekik nem küldünk meghívót.
  activeEmails: string[]
  onInvited: (email: string) => void
  onClose: () => void
}) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      {/* Telefonon ne ugorjon fel a billentyűzet az e-mail-mezőre: a link megosztása az első teendő. A meghívás a
          kezdőlapról oldalváltással nyílik, ezért az „érintéssel nyílt” jelzés nem elég. */}
      <DialogContent initialFocus={() => !window.matchMedia("(pointer: coarse)").matches} className="max-w-lg gap-0 rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle className="text-xl font-bold tracking-tight">Hívd meg a csapatodat</DialogTitle>
          <DialogDescription className="sr-only">Meghívás linkkel vagy e-mailben</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-6 px-5 py-5">
          <LinkInvite boatId={boatId} boatName={boatName} />
          <EmailInvite boatId={boatId} activeEmails={activeEmails} onInvited={onInvited} />
        </div>
      </DialogContent>
    </Dialog>
  )
}

function LinkInvite({ boatId, boatName }: { boatId: string; boatName: string }) {
  const [data, setData] = useState<InviteLinkState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirming, setConfirming] = useState<"create" | "disable" | null>(null)

  useEffect(() => {
    let active = true
    requestLink(boatId)
      // Az első megnyitáskor és lejárat után rögtön van link. Ha a kapitány kapcsolta ki, csak a kérésére lesz új.
      .then((state) => (state.state === "none" || state.state === "expired" ? requestLink(boatId, "create") : state))
      .then((state) => {
        if (active) setData(state)
      })
      .catch((loadError: unknown) => {
        console.error("Meghívó link betöltési hiba:", loadError)
        if (active) setError(loadError instanceof Error ? loadError.message : "A meghívó linket most nem sikerült betölteni.")
      })
    return () => {
      active = false
    }
  }, [boatId])

  async function change(action: "create" | "disable") {
    setBusy(true)
    setError(null)
    try {
      setData(await requestLink(boatId, action))
      setConfirming(null)
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : "A módosítás nem sikerült. Próbáld újra.")
    } finally {
      setBusy(false)
    }
  }

  const url = data?.link ? `${window.location.origin}/csatlakozas/${data.link.code}` : null
  // Az appban a telefon megosztó bővítménye, böngészőben a navigator.share (lib/native-share.ts).
  const canShare = nativeShareAvailable() || (typeof navigator !== "undefined" && typeof navigator.share === "function")

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError("A másolás nem sikerült. Jelöld ki a linket, és másold kézzel.")
    }
  }

  async function share() {
    if (!url) return
    // Ha a megosztót nem sikerült megnyitni, a link másolása a tartalék; a bezárása nem hiba.
    const opened = await shareLink({ title: `Csatlakozz ${hungarianArticle(boatName)} ${boatName} csapatához`, text: "Itt látod az eseményeinket, és jelezheted, mikor jössz:", url })
    if (!opened) void copy()
  }

  const quietButton = "inline-flex h-11 items-center rounded-lg px-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-card/70 disabled:opacity-60"

  return (
    <section aria-labelledby="invite-link-title" className="flex flex-col gap-3 rounded-2xl bg-brand-soft p-4">
      <div>
        <h3 id="invite-link-title" className="text-base font-semibold">Egy link az egész csapatnak</h3>
        <p className="mt-1 text-sm leading-relaxed text-foreground/80">
          Másold be a WhatsApp- vagy Messenger-csoportotokba. Aki megnyitja, kéri a felvételét, te pedig jóváhagyod.
        </p>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {!data && !error ? <Skeleton className="h-28 w-full" /> : null}
      {data && url ? (
        <>
          <input
            aria-label="A csapat meghívó linkje"
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
            className="h-12 w-full rounded-lg border border-border bg-card px-3.5 text-[15px] outline-none focus-visible:border-brand-ink"
          />
          <div className={`grid gap-2 ${canShare ? "grid-cols-2" : ""}`}>
            {canShare ? (
              <Button type="button" onClick={() => void share()} className="h-12 bg-brand! text-[15px] font-semibold text-white! hover:bg-brand/90!">
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Megosztás
              </Button>
            ) : null}
            <Button
              type="button"
              variant={canShare ? "outline" : "default"}
              onClick={() => void copy()}
              className={`h-12 text-[15px] font-semibold ${canShare ? "bg-card text-brand-ink" : "bg-brand! text-white! hover:bg-brand/90!"}`}
            >
              <span role="status">{copied ? "Másolva" : "Link másolása"}</span>
            </Button>
          </div>
          {confirming ? (
            <div className="flex flex-col gap-2 rounded-xl bg-card px-3.5 py-3">
              <p className="text-sm">{confirming === "create" ? "Az új linkkel a mostani megszűnik. Akinek azt küldted el, annak újra kell küldened." : "A link többet nem nyílik meg. A már beérkezett kérésekről továbbra is dönthetsz."}</p>
              <div className="flex gap-2">
                <Button type="button" disabled={busy} onClick={() => void change(confirming)} className="h-10 bg-brand! text-white! hover:bg-brand/90!">
                  {busy ? "Mentés..." : confirming === "create" ? "Új linket kérek" : "Kikapcsolom"}
                </Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirming(null)} className="h-10">Mégse</Button>
              </div>
            </div>
          ) : (
            <div className="-mb-1.5 flex flex-wrap items-center justify-between gap-x-3">
              <span className="text-sm text-foreground/75">Érvényes: {formatDay(budapestDateKey(new Date(data.link!.expiresAt)))}</span>
              <span className="-mr-2.5 flex">
                <button type="button" onClick={() => setConfirming("create")} className={quietButton}>Új link</button>
                <button type="button" onClick={() => setConfirming("disable")} className={quietButton}>Kikapcsolom</button>
              </span>
            </div>
          )}
        </>
      ) : data ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-foreground/80">A link most ki van kapcsolva.</p>
          <Button type="button" disabled={busy} onClick={() => void change("create")} className="h-11 bg-brand! font-semibold text-white! hover:bg-brand/90!">
            {busy ? "Készül..." : "Új link készítése"}
          </Button>
        </div>
      ) : null}
    </section>
  )
}

function EmailInvite({ boatId, activeEmails, onInvited }: { boatId: string; activeEmails: string[]; onInvited: (email: string) => void }) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [sentCount, setSentCount] = useState<number | null>(null)
  const [failures, setFailures] = useState<{ email: string; reason: string }[]>([])

  async function send() {
    const { addresses, invalid } = parseAddresses(text)
    setSentCount(null)
    setFailures([])
    if (invalid.length > 0) return setError(`Ez nem e-mail-cím: ${invalid.slice(0, 3).join(", ")}`)
    if (addresses.length === 0) return setError("Írj be legalább egy e-mail-címet.")
    if (addresses.length > MAX_ADDRESSES) return setError(`Egyszerre legfeljebb ${MAX_ADDRESSES} címre küldhetsz meghívót.`)
    setError(null)

    const failed: { email: string; reason: string }[] = []
    let sent = 0
    for (const [index, email] of addresses.entries()) {
      setProgress({ done: index, total: addresses.length })
      if (activeEmails.includes(email)) {
        failed.push({ email, reason: "már csapattag" })
        continue
      }
      try {
        const response = await authorizedFetch("/api/boat-team/invite", { method: "POST", body: JSON.stringify({ boatId, email, invitedName: nameFromEmail(email) }) })
        const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }
        if (!response.ok || !result.ok) throw new Error(result.error || "nem sikerült elküldeni")
        sent += 1
        onInvited(email)
      } catch (sendError) {
        failed.push({ email, reason: sendError instanceof Error ? sendError.message : "nem sikerült elküldeni" })
      }
    }
    setProgress(null)
    setSentCount(sent)
    setFailures(failed)
    // Ami nem ment el, az a mezőben marad, hogy javítható vagy újraküldhető legyen.
    setText(failed.map((row) => row.email).join("\n"))
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!progress) void send()
      }}
      className="flex flex-col gap-2"
    >
      <label htmlFor="invite-addresses" className="text-base font-semibold">Vagy e-mailben</label>
      <textarea
        id="invite-addresses"
        rows={3}
        value={text}
        disabled={progress !== null}
        onChange={(event) => {
          setText(event.target.value)
          setError(null)
        }}
        placeholder="anna@pelda.hu, gergo@pelda.hu"
        autoCapitalize="none"
        spellCheck={false}
        aria-invalid={!!error}
        aria-describedby="invite-addresses-help"
        className="w-full resize-y rounded-lg border border-input bg-transparent px-3.5 py-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      />
      <p id="invite-addresses-help" className="text-sm text-muted-foreground">Több címet vesszővel vagy új sorban írj be. A meghívó 7 napig érvényes.</p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {sentCount !== null && sentCount > 0 ? <p role="status" className="text-sm font-medium text-success-ink">{sentCount === 1 ? "A meghívó elment." : `${sentCount} meghívó elment.`}</p> : null}
      {failures.length > 0 ? (
        <ul role="alert" className="flex flex-col gap-1 text-sm text-destructive">
          {failures.map((row) => <li key={row.email} className="break-words">{row.email}: {row.reason}</li>)}
        </ul>
      ) : null}
      <Button type="submit" variant="outline" disabled={progress !== null} className="mt-1 h-12 text-[15px] font-semibold text-brand-ink">
        {progress ? `Küldés: ${progress.done + 1} / ${progress.total}` : "Meghívók küldése"}
      </Button>
    </form>
  )
}

// Amíg a meghívott nem csatlakozik, a listán a címéből képzett név látszik.
export function nameFromEmail(email: string) {
  return (email.split("@")[0] || "Csapattag").replace(/[._-]+/g, " ").replace(/(^|\s)\S/g, (character) => character.toUpperCase())
}
