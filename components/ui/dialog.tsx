"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useTouchScrollGuard } from "@/components/use-touch-scroll-guard"
import { useSwipeToClose } from "@/components/use-swipe-to-close"
import { useKeyboardLift } from "@/components/use-keyboard-lift"
import { XIcon } from "lucide-react"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

// sheet: telefonon alulról nyíló lap, nagyobb képernyőn ugyanaz a középső ablak. A lap telefonon lefelé húzva is
// bezárul; swipeToClose={false}, ha a tartalma (például egy félkész űrlap) nem veszhet el egy véletlen húzással.
// dimParent: másik ablakból nyílik, és az alatta lévő ablakot is elhalványítja (a Base UI magától nem teszi).
// liftAboveKeyboard: rövid ablak beviteli mezővel; telefonon a billentyűzet nyitásakor az ablak feljebb csúszik (csak translate).
function DialogContent({
  className,
  children,
  showCloseButton = true,
  sheet = false,
  swipeToClose = true,
  dimParent = false,
  liftAboveKeyboard = false,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  sheet?: boolean
  swipeToClose?: boolean
  dimParent?: boolean
  liftAboveKeyboard?: boolean
}) {
  const canSwipe = sheet && swipeToClose
  // A húzás a rejtett bezárás gombon át zár, így a hívó onOpenChange-e ugyanúgy dönt, mint az X-nél.
  const swipeCloseRef = React.useRef<HTMLButtonElement | null>(null)
  const swipeRef = useSwipeToClose(() => swipeCloseRef.current?.click(), canSwipe)
  const [viewportEl, setViewportEl] = React.useState<HTMLDivElement | null>(null)
  // iPhone-on a háttér ne mozogjon az ablak görgetésekor (a Base UI görgetészára ott nem hat).
  // Billentyűzet-illesztést (a tartó átméretezése, alsó margó, kézi görgetés) NEM végzünk: 2026-12-20/21-én iPhone-on
  // mindhárom változata megszüntette a tartó görgethetőségét, amíg a billentyűzet nyitva volt; lásd memória: dialog-placement.
  useTouchScrollGuard(viewportEl)
  // Kivétel: a rövid ablakot magát (nem a tartót) feljebb toljuk, ha a billentyűzet a mezőjét takarná.
  useKeyboardLift(viewportEl, liftAboveKeyboard)
  return (
    <DialogPortal>
      <DialogOverlay forceRender={dimParent} />
      {/* items-center helyett my-auto: a rövid ablak (megerősítés, kis űrlap) telefonon is függőlegesen középen áll, a
          képernyőnél magasabb ablak pedig a tetejétől görgethető: a szabad hely hiányában az auto margó 0, így a teteje
          nem csúszik ki a görgethető területből. Középen a tartalom növekedése (hibaüzenet) szimmetrikus, nem ugrik. */}
      <DialogPrimitive.Viewport
        ref={setViewportEl}
        className={cn(
          "fixed inset-0 z-50 flex items-start justify-center overflow-x-hidden overflow-y-auto overscroll-y-contain p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] touch-pan-y [-webkit-overflow-scrolling:touch] sm:p-6 sm:pt-[max(1.5rem,env(safe-area-inset-top))] sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]",
          sheet && "p-0 pt-[env(safe-area-inset-top)] pb-0 sm:p-6 sm:pt-[max(1.5rem,env(safe-area-inset-top))] sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        )}
      >
        <DialogPrimitive.Popup
          ref={canSwipe ? swipeRef : undefined}
          data-slot="dialog-content"
          className={cn(
            "relative grid w-full max-w-full grid-cols-1 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            // Ablak: mindenhol középen. Lap: telefonon alulra tapad (mt-auto), a lap alja a telefon alsó sávja (home-csík,
            // gesztussáv) fölött ér véget (böngészőben ez 0); nagyobb képernyőn ugyanaz a középső ablak.
            sheet
              ? "mt-auto rounded-t-2xl rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] sm:my-auto sm:rounded-2xl max-sm:data-open:slide-in-from-bottom-10 max-sm:data-open:zoom-in-100"
              : "my-auto",
            className
          )}
          {...props}
        >
          {children}
          {canSwipe ? <DialogPrimitive.Close ref={swipeCloseRef} hidden tabIndex={-1} aria-hidden="true" /> : null}
          {showCloseButton && (
            <DialogPrimitive.Close
              data-slot="dialog-close"
              render={
                <Button
                  variant="ghost"
                  className="absolute top-2 right-2"
                  size="icon-sm"
                />
              }
            >
              <XIcon
              />
              <span className="sr-only">Bezárás</span>
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Viewport>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Bezárás
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
