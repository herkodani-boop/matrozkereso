"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { authorizedFetch } from "@/components/crew/crew-data"
import { forgetBrowseResults } from "@/components/listing/browse-memory"
import type { BlockedPerson } from "@/lib/user-blocks"

// Profilom › Letiltott felhasználók. Csak akkor jelenik meg, ha valakit letiltottál; feloldáskor a másik fél
// nem kap értesítést.
export function BlockedUsers() {
  const [people, setPeople] = useState<BlockedPerson[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    authorizedFetch("/api/users/block", { method: "POST", body: JSON.stringify({ action: "list" }) })
      .then(async (response) => {
        const result = (await response.json().catch(() => ({}))) as { blocked?: BlockedPerson[] }
        if (active && response.ok && result.blocked) setPeople(result.blocked)
      })
      .catch((loadError: unknown) => console.error("A letiltottak listája nem töltődött be:", loadError))
    return () => {
      active = false
    }
  }, [])

  async function unblock(person: BlockedPerson) {
    if (busy) return
    setBusy(person.id)
    setError(null)
    setNotice(null)
    try {
      const response = await authorizedFetch("/api/users/block", { method: "POST", body: JSON.stringify({ action: "unblock", userId: person.id }) })
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!response.ok || !result.ok) throw new Error(result.error || "A feloldás nem sikerült. Próbáld újra.")
      setPeople((previous) => previous?.filter((item) => item.id !== person.id) ?? null)
      setNotice(`Feloldottad: ${person.name}.`)
      forgetBrowseResults()
    } catch (unblockError) {
      setError(unblockError instanceof Error ? unblockError.message : "A feloldás nem sikerült. Próbáld újra.")
    } finally {
      setBusy(null)
    }
  }

  if (people === null || (people.length === 0 && !notice)) return null

  return (
    <section aria-labelledby="blocked-users-title" className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <header className="mb-4">
        <h2 id="blocked-users-title" className="text-lg font-semibold text-foreground">Letiltott felhasználók</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Egymás hirdetéseit nem látjátok, és nem jelentkezhettek egymás hirdetésére. A feloldásról nem kap értesítést.</p>
      </header>
      <div role="status">{notice ? <p className="mb-3 rounded-xl bg-success-soft px-4 py-3 text-[15px] text-success-ink">{notice}</p> : null}</div>
      {error ? <p role="alert" className="mb-3 text-sm text-destructive">{error}</p> : null}
      {people.length > 0 ? (
        <ul className="rounded-2xl border border-border px-4">
          {people.map((person) => (
            <li key={person.id} className="flex items-center gap-3 border-b border-border/70 py-3 last:border-b-0">
              {person.avatarUrl ? (
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                  <Image src={person.avatarUrl} alt="" fill className="object-cover" sizes="40px" />
                </span>
              ) : (
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary font-semibold text-brand-ink">
                  {person.name.charAt(0).toUpperCase()}
                </span>
              )}
              <p className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{person.name}</p>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void unblock(person)}
                aria-label={`Feloldás: ${person.name}`}
                className="inline-flex h-11 shrink-0 items-center rounded-xl border border-border px-3.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
              >
                {busy === person.id ? "Feloldás…" : "Feloldás"}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
