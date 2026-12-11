// A böngésző beépített fordítója (Chrome, Google Fordító) és egyes bővítmények kicserélik a lap szövegeit: a szöveges
// csomópont helyére <font> elem kerül. A React erről nem tud, és később a régi csomópontot próbálja eltávolítani, vagy
// elé szúrni valamit (például a „Mégsem tudok menni” gombban a töltésjelzőt). A böngésző ilyenkor hibát dob, és az oldal
// a „Valami elromlott” képre esik (https://github.com/facebook/react/issues/11538).
//
// A védelem ezt a két műveletet teszi türelmessé: ami már nincs a helyén, azt nem távolítja el; ha a viszonyítási pont
// be van csomagolva, a csomagoló elé szúr, ha kikerült a lapból, a végére. Csendben teszi, mert a hibanapló a
// console.error-t is gyűjti, és egy lefordított lap minden kattintása oda kerülne. A frissülő szöveg a lefordított
// lapon ettől még a régi maradhat: azt a fordító nem követi.
const MARK = "__matrozkeresoTranslateGuard"

type GuardedPrototype = Node & { [MARK]?: true }

export function installTranslateGuard(): () => void {
  if (typeof Node !== "function") return () => {}
  const prototype = Node.prototype as GuardedPrototype
  if (prototype[MARK]) return () => {}

  const originalRemoveChild = prototype.removeChild
  const originalInsertBefore = prototype.insertBefore

  prototype.removeChild = function removeChild<T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child
    return originalRemoveChild.call(this, child) as T
  }

  prototype.insertBefore = function insertBefore<T extends Node>(this: Node, node: T, reference: Node | null): T {
    let anchor = reference
    while (anchor && anchor.parentNode !== this) anchor = anchor.parentNode
    return originalInsertBefore.call(this, node, anchor) as T
  }

  prototype[MARK] = true
  return () => {
    prototype.removeChild = originalRemoveChild
    prototype.insertBefore = originalInsertBefore
    delete prototype[MARK]
  }
}
