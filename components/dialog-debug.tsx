"use client"

// IDEIGLENES mérőpanel: csak a teszt-appban (UA: MatrozkeresoTest) jelenik meg a felugró ablakokban, a billentyűzetes
// görgetés hibájának felderítésére. Koppintásra váltogatja, melyik új rész (F: billentyűzet-illesztés, G: érintés-őr) aktív.
import { useEffect, useState } from "react"
import { fitDebug } from "@/components/use-keyboard-fit"
import { guardStats } from "@/components/use-touch-scroll-guard"

export function DialogDebug({ viewport }: { viewport: HTMLElement | null }) {
  // A panel a Portalban, csak nyitás után kerül a DOM-ba, így a kliensen számolt kezdőérték nem okoz eltérést.
  const [enabled] = useState(() => typeof navigator !== "undefined" && navigator.userAgent.includes("MatrozkeresoTest"))
  const [text, setText] = useState("")
  const [, force] = useState(0)
  useEffect(() => {
    if (!enabled || !viewport) return
    const id = window.setInterval(() => {
      const vv = window.visualViewport
      const r = viewport.getBoundingClientRect()
      setText(
        [
          `ih ${window.innerHeight} vv ${vv ? `${Math.round(vv.height)}/${Math.round(vv.offsetTop)}/${Math.round(vv.pageTop)}` : "-"} sy ${Math.round(window.scrollY)}`,
          `VP ${Math.round(r.top)}-${Math.round(r.bottom)} st ${Math.round(viewport.scrollTop)} sh ${viewport.scrollHeight} ch ${viewport.clientHeight}`,
          `style ${viewport.style.top || "-"}/${viewport.style.height || "-"}`,
          `touch ${guardStats.total} blokk ${guardStats.blocked} | ${guardStats.last}`,
          `F ${fitDebug.off ? "KI" : "be"}  G ${guardStats.off ? "KI" : "be"}  (koppints)`,
        ].join("\n")
      )
    }, 250)
    return () => window.clearInterval(id)
  }, [enabled, viewport])
  if (!enabled) return null
  return (
    <button
      type="button"
      onClick={() => {
        // be/be -> F ki -> G ki -> mindkettő ki -> be/be
        if (!fitDebug.off && !guardStats.off) fitDebug.off = true
        else if (fitDebug.off && !guardStats.off) { fitDebug.off = false; guardStats.off = true }
        else if (!fitDebug.off && guardStats.off) fitDebug.off = true
        else { fitDebug.off = false; guardStats.off = false }
        force((n) => n + 1)
      }}
      className="fixed top-14 left-1 z-[80] max-w-[92vw] rounded bg-black/80 p-1 text-left font-mono text-[10px] leading-tight whitespace-pre text-lime-300"
    >
      {text}
    </button>
  )
}
