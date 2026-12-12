import { describe, expect, it } from "vitest"
import { dailyJobHealth } from "@/lib/daily-job"

// Reggel 7-kor (budapesti idő) nézzük: a tegnap esti futásnak kellett lefutnia.
const morning = new Date("2026-12-15T06:15:00Z")

describe("dailyJobHealth", () => {
  it("is fine when yesterday evening's run finished", () => {
    expect(dailyJobHealth({ run_on: "2026-12-14", finished_at: "2026-12-14T16:02:00Z" }, morning)).toEqual({ ok: true, lastRun: "2026-12-14", finished: true })
  })

  it("is fine after today's run too", () => {
    expect(dailyJobHealth({ run_on: "2026-12-15", finished_at: "2026-12-15T16:02:00Z" }, new Date("2026-12-15T18:00:00Z")).ok).toBe(true)
  })

  it("raises the alarm when last evening's run is missing, stuck, or there was none at all", () => {
    expect(dailyJobHealth({ run_on: "2026-12-13", finished_at: "2026-12-13T16:02:00Z" }, morning)).toEqual({ ok: false, lastRun: "2026-12-13", finished: true })
    expect(dailyJobHealth({ run_on: "2026-12-14", finished_at: null }, morning)).toEqual({ ok: false, lastRun: "2026-12-14", finished: false })
    expect(dailyJobHealth(null, morning)).toEqual({ ok: false, lastRun: null, finished: false })
  })
})
