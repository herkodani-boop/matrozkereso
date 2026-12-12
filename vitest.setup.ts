import "@testing-library/jest-dom/vitest"
import { vi } from "vitest"

// A próbák soha nem hívják a valódi Claude API-t, akkor sem, ha a gépen be van állítva kulcs (lib/ai-writer.ts).
delete process.env.ANTHROPIC_API_KEY

// A next/font a teszt alatt nem tölt le betűtípust: elég egy osztálynév.
vi.mock("next/font/google", () => {
  const font = () => ({ className: "font-teszt", variable: "--font-teszt", style: { fontFamily: "teszt" } })
  return { Roboto: font, Geist: font, Geist_Mono: font }
})
