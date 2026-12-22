"use client"

import { useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { X } from "lucide-react"
import { isTermsChangeInForce } from "@/lib/terms-change"

const KEY = "matrozkereso:terms-change-2027-01-08"

function readPending() {
  if (isTermsChangeInForce()) return false
  try {
    return window.localStorage.getItem(KEY) !== "closed"
  } catch {
    return true
  }
}

const subscribe = () => () => {}

// A belépettek kezdőlapjának tetején, az ÁSZF módosításának napjáig (lib/terms-change.ts). A bezárást a böngésző jegyzi meg.
export function TermsChangeNotice() {
  const pending = useSyncExternalStore(subscribe, readPending, () => false)
  const [closed, setClosed] = useState(false)
  if (!pending || closed) return null

  function close() {
    setClosed(true)
    try {
      window.localStorage.setItem(KEY, "closed")
    } catch {
      // Tiltott tárolónál csak erre a megtekintésre tűnik el.
    }
  }

  return (
    <aside aria-label="Az ÁSZF módosítása" className="border-b border-border bg-brand-soft">
      <div className="mx-auto flex max-w-6xl items-start gap-2 py-1.5 pl-4 pr-1.5 sm:items-center sm:pl-6 sm:pr-4">
        <p className="min-w-0 flex-1 py-2 text-sm leading-6 text-foreground">
          Január 8-tól módosul az ÁSZF: a kapitány csak az elfogadás után kapja meg a jelentkező elérhetőségét.{" "}
          <Link href="/aszf#valtozas" className="font-semibold text-brand-ink underline underline-offset-4">
            Részletek
          </Link>
        </p>
        <button
          type="button"
          onClick={close}
          aria-label="Az ÁSZF módosításáról szóló értesítés bezárása"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-foreground/70 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  )
}
