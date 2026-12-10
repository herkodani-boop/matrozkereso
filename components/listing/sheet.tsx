"use client"

import type { ReactNode } from "react"
import { X } from "lucide-react"
import { DialogClose, DialogTitle } from "@/components/ui/dialog"

// Az alulról nyíló lapok fejléce: cím és ujjnyi méretű bezárás gomb.

export function SheetClose({ className = "" }: { className?: string }) {
  return (
    <DialogClose
      aria-label="Bezárás"
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-ink ${className}`}
    >
      <X className="h-5 w-5" aria-hidden="true" />
    </DialogClose>
  )
}

export function SheetHeader({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex shrink-0 items-center justify-between gap-3 pl-5 pr-2.5 ${className}`}>
      <DialogTitle className="text-xl font-bold leading-tight tracking-tight">{children}</DialogTitle>
      <SheetClose />
    </div>
  )
}
