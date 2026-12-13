"use client"

import { useEffect, useState } from "react"

export function useActionFeedback() {
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    if (!actionNotice && !actionError) return

    const timeoutId = window.setTimeout(() => {
      setActionNotice(null)
      setActionError(null)
    }, actionError ? 10000 : 6000)

    return () => window.clearTimeout(timeoutId)
  }, [actionNotice, actionError])

  return { actionNotice, setActionNotice, actionError, setActionError }
}

export type ActionFeedback = ReturnType<typeof useActionFeedback>
