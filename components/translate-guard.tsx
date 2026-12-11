"use client"

import { installTranslateGuard } from "@/lib/translate-guard"

// A modul betöltésekor települ, még mielőtt bárki lefordíthatná a lapot. A szerveren nincs Node, ott nem csinál semmit.
installTranslateGuard()

export function TranslateGuard() {
  return null
}
