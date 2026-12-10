import type { Instrumentation } from "next"

const enabled = () => process.env.NEXT_RUNTIME === "nodejs" && process.env.VERCEL === "1"

// Induláskor fut egyszer: bekapcsolja a szerver hibáinak naplózását (lib/error-capture.ts).
export async function register() {
  if (!enabled()) return
  const { captureServerErrors } = await import("@/lib/error-capture")
  captureServerErrors()
}

// A kezeletlen szerverhibák, az érintett oldal címével.
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  if (!enabled()) return
  const { recordServerError } = await import("@/lib/error-capture")
  const cause = error instanceof Error ? error : new Error(String(error))
  recordServerError({ message: cause.message, detail: cause.stack, pagePath: request.path })
}
