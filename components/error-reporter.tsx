"use client"

import { useEffect } from "react"
import { reportBrowserError } from "@/lib/report-browser-error"

function describe(value: unknown) {
  if (value instanceof Error) return { message: value.message, detail: value.stack }
  if (value && typeof value === "object" && "message" in value) return { message: String(value.message), detail: undefined }
  return { message: String(value), detail: undefined }
}

// A kezeletlen hibákat és az oldal által naplózott hibákat ("… hiba:", "… nem sikerült") továbbítja.
export function ErrorReporter() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => reportBrowserError(event.message, event.error instanceof Error ? event.error.stack : null)
    const onRejection = (event: PromiseRejectionEvent) => {
      const { message, detail } = describe(event.reason)
      reportBrowserError(message, detail)
    }
    const original = console.error
    console.error = (...parts: unknown[]) => {
      original(...parts)
      const [label, cause] = parts
      if (typeof label !== "string" || !/hiba|nem sikerült/i.test(label)) return
      const { message, detail } = describe(cause ?? "")
      reportBrowserError(`${label} ${message}`.trim(), detail)
    }
    window.addEventListener("error", onError)
    window.addEventListener("unhandledrejection", onRejection)
    return () => {
      console.error = original
      window.removeEventListener("error", onError)
      window.removeEventListener("unhandledrejection", onRejection)
    }
  }, [])

  return null
}
