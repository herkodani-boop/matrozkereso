"use client"

import Link from "next/link"
import { useEffect, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

// Telefonon (640 px alatt) a fő menü alsó sávja: ikon + felirat, egyenlő szélességű gombok. A sáv magasságát a
// globals.css --tab-bar-h változója adja (a body alsó paddingje és a sáv fölé kerülő elemek ezt használják).
export type MobileTab = {
  key: string
  label: string
  // Szűk telefonon, ahol öt gomb osztozik: a felirat rövid változata (a teljes az aria-labelben marad).
  shortLabel?: string
  icon?: LucideIcon
  // Ikon helyett (Profilom: a saját kép vagy monogram).
  avatar?: ReactNode
  href?: string
  onClick?: (event: ReactMouseEvent<HTMLElement>) => void
  active?: boolean
  badge?: number
  // Teli kék gomb: a Belépés, hogy a regisztráció útja ne vesszen el a kiürült fejlécben.
  accent?: boolean
  // Felugró menüt nyit (Profilom).
  popup?: { open: boolean }
}

function TabGlyph({ tab }: { tab: MobileTab }) {
  const Icon = tab.icon
  const pill = tab.accent
    ? "bg-brand text-white dark:ring-1 dark:ring-inset dark:ring-brand-ink/40"
    : tab.active
      ? "bg-brand-soft text-brand-ink"
      : "text-muted-foreground"
  return (
    <span className={`relative flex h-7 w-14 items-center justify-center rounded-full transition-colors ${pill}`}>
      {tab.avatar ? (
        <span className={`flex rounded-full ${tab.active ? "ring-2 ring-brand-ink" : ""}`}>{tab.avatar}</span>
      ) : Icon ? (
        <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
      ) : null}
      {tab.badge ? (
        <span className="absolute -top-1.5 right-1 box-border min-w-[18px] rounded-full border-2 border-background bg-brand-orange px-[3px] text-center text-[11px] leading-[14px] font-bold text-brand-orange-foreground">
          {tab.badge}
          <span className="sr-only"> válaszra vár</span>
        </span>
      ) : null}
    </span>
  )
}

// Ennyi idő után a megérintett gomb akkor is visszaáll, ha az oldalváltás végül nem történt meg.
const PENDING_MAX_MS = 8000

export function MobileTabBar({ tabs, ready }: { tabs: MobileTab[]; ready: boolean }) {
  // Az oldalváltás végén (a szerver válaszára várva, lassú hálón akár másodpercekig) vált át az aktuális útvonal, és vele a
  // tab.active. Addig a megérintett gomb már aktívnak látszik. A from a megérintéskori aktív gomb: ha az útvonal változik,
  // a függő jelzés lejár.
  const [pending, setPending] = useState<{ key: string; from: string | null } | null>(null)
  const activeKey = tabs.find((tab) => tab.active)?.key ?? null
  // Az útvonal váltásakor a függő jelzés lejár (különben egy későbbi visszatéréskor újra felbukkanna).
  if (pending && pending.from !== activeKey) setPending(null)
  const pendingKey = pending && pending.from === activeKey ? pending.key : null

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => setPending(null), PENDING_MAX_MS)
    return () => window.clearTimeout(timer)
  }, [pending])

  return (
    <nav
      aria-label="Fő navigáció"
      data-mobile-tab-bar
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(16,26,47,0.06)] sm:hidden"
    >
      {/* Amíg nem tudjuk, ki van bejelentkezve (és kapitány-e), a sáv üres, de a helye megvan: így a gombok nem ugrálnak. */}
      <div className={`flex h-14 ${ready ? "" : "invisible"}`} aria-hidden={ready ? undefined : true}>
        {tabs.map((original) => {
          const tab = pendingKey ? { ...original, active: original.key === pendingKey } : original
          const className = `flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] outline-none focus-visible:bg-muted ${
            tab.active || tab.accent ? "text-brand-ink" : "text-muted-foreground"
          }`
          const content = (
            <>
              <TabGlyph tab={tab} />
              <span className={`max-w-full truncate px-0.5 text-[11px] leading-[13px] ${tab.active || tab.accent ? "font-bold" : "font-semibold"}`}>
                {tab.shortLabel ?? tab.label}
              </span>
            </>
          )
          if (tab.href) {
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-label={tab.label}
                aria-current={tab.active ? "page" : undefined}
                onClick={(event) => {
                  tab.onClick?.(event)
                  // Csak a sima koppintás visz el az oldalról; Ctrl/Cmd-kattintás új lapot nyit, az aktuális marad.
                  const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
                  if (plain && !event.defaultPrevented && !original.active) setPending({ key: original.key, from: activeKey })
                }}
                className={className}
              >
                {content}
              </Link>
            )
          }
          return (
            <button
              key={tab.key}
              type="button"
              aria-label={tab.label}
              aria-haspopup={tab.popup ? "menu" : undefined}
              aria-expanded={tab.popup ? tab.popup.open : undefined}
              aria-current={tab.active && !tab.popup ? "page" : undefined}
              onClick={tab.onClick}
              className={className}
            >
              {content}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
