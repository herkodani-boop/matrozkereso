import "@testing-library/jest-dom/vitest"
import { vi } from "vitest"

// A next/font a teszt alatt nem tölt le betűtípust: elég egy osztálynév.
vi.mock("next/font/google", () => {
  const font = () => ({ className: "font-teszt", variable: "--font-teszt", style: { fontFamily: "teszt" } })
  return { Roboto: font, Geist: font, Geist_Mono: font }
})
