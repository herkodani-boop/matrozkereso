"use client"

import Link from "next/link"
import { useEffect, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

// Telefonon (640 px alatt) a fő menü alsó sávja: lebegő, lekerekített üvegsáv (globals.css .tab-bar-glass), ikon +
// felirat, egyenlő szélességű gombok, az aktív mögött átcsúszó kapszulával. A sáv méretét és helyét a globals.css
// --tab-bar-h és --tab-bar-gap változója adja; a body alsó paddingje és a sáv fölé kerülő elemek a --bottom-inset-et használják.
export type MobileTab = {
  key: string
  label: string
  // Szűk telefonon, ahol öt gomb osztozik: a felirat rövid változata (a teljes az aria-labelben marad).
  shortLabel?: string
  // Csak a legszűkebb telefonon (380 px alatt, például 360 px-es androidos): a felirat rövid változata; szélesebben a teljes.
  narrowLabel?: string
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
  return (
    <span className="relative flex h-6 items-center justify-center">
      {tab.avatar ? (
        <span className={`flex rounded-full ${tab.active ? "ring-2 ring-brand-ink" : ""}`}>{tab.avatar}</span>
      ) : Icon ? (
        <Icon className="h-6 w-6" aria-hidden="true" />
      ) : null}
      {tab.badge ? (
        <span className="absolute -top-1 -right-2.5 box-border min-w-[18px] rounded-full bg-brand-orange px-1 text-center text-[11px] leading-[18px] font-bold text-brand-orange-foreground">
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

  // Az aktív gomb sorszáma a kapszulához (a Belépés teli kék gombja nem kap kapszulát); nincs aktív: a kapszula elrejtve.
  const pillIndex = tabs.findIndex((tab) => (pendingKey ? tab.key === pendingKey : tab.active) && !tab.accent)

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => setPending(null), PENDING_MAX_MS)
    return () => window.clearTimeout(timer)
  }, [pending])

  return (
    <nav
      aria-label="Fő navigáció"
      data-mobile-tab-bar
      className="tab-bar-glass fixed inset-x-[max(0.875rem,env(safe-area-inset-left))] bottom-(--tab-bar-gap) z-40 box-border h-(--tab-bar-h) rounded-full p-1 sm:hidden"
    >
      {/* Amíg nem tudjuk, ki van bejelentkezve (és kapitány-e), a sáv üres, de a helye megvan: így a gombok nem ugrálnak. */}
      <div className={`relative flex h-full ${ready ? "" : "invisible"}`} aria-hidden={ready ? undefined : true}>
        {/* Az aktív gomb mögötti kapszula: egyenlő szélességű gombokon az oszlop szélességével csúszik át az újra. */}
        {tabs.length > 0 ? (
          <span
            aria-hidden="true"
            data-tab-pill
            className="tab-bar-pill pointer-events-none absolute inset-y-0 left-0 rounded-full"
            style={{
              width: `${100 / tabs.length}%`,
              transform: `translateX(${Math.max(pillIndex, 0) * 100}%)`,
              opacity: pillIndex >= 0 ? 1 : 0,
            }}
          />
        ) : null}
        {tabs.map((original) => {
          const tab = pendingKey ? { ...original, active: original.key === pendingKey } : original
          const className = `relative z-10 flex min-w-0 flex-1 flex-col items-center justify-center gap-[3px] rounded-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-ink ${
            tab.accent ? "text-white" : tab.active ? "text-(--tab-active)" : "text-(--tab-idle)"
          }`
          const content = (
            <>
              {tab.accent ? (
                <span aria-hidden="true" className="absolute inset-0.5 -z-10 rounded-full bg-brand dark:ring-1 dark:ring-inset dark:ring-brand-ink/40" />
              ) : null}
              <TabGlyph tab={tab} />
              <span className={`max-w-full truncate px-0.5 text-[11px] leading-[13px] ${tab.active || tab.accent ? "font-bold" : "font-semibold"}`}>
                {tab.narrowLabel && !tab.shortLabel ? (
                  <>
                    <span className="max-[379px]:hidden">{tab.label}</span>
                    <span aria-hidden="true" className="min-[380px]:hidden">{tab.narrowLabel}</span>
                  </>
                ) : (
                  (tab.shortLabel ?? tab.label)
                )}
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
