import { authorizedFetch } from "@/components/crew/crew-data"

// Mentés után a böngészőből: Claude a háttérben megnézi a nyilvános szöveget és a képet (app/api/moderation/check).
// Nem várunk rá, és ha nem sikerül, a napi futás pótolja.
export function requestModeration(kind: "listing" | "boat" | "event" | "profile", id: string | null | undefined) {
  if (!id) return
  void authorizedFetch("/api/moderation/check", { method: "POST", body: JSON.stringify({ kind, id }) }).catch(() => undefined)
}
