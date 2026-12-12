import { describe, expect, it } from "vitest"
import type { AdminStats } from "@/lib/admin-stats"
import { isWeeklyReportDay, renderWeeklyReport, weeklyFacts, weeklyPrompt, weeklySubject, type WeeklyCounts } from "@/lib/weekly-report"

const now = new Date("2026-12-14T16:30:00Z")
const stats: AdminStats = {
  generatedAt: now.toISOString(),
  users: { total: 42, new7: 9, new30: 42, captains: 6 },
  teams: { boats: 7, withTeam: 4, members: 15, joined30: 15 },
  invites: { part: 3, whole: 5, linkJoins30: 8, pendingRequests: 1 },
  answers: { events: 12, answered: { part: 20, whole: 30 }, onTime: { part: 14, whole: 30 } },
  listings: { open: 5, new30: 6 },
  applications: { last30: 11, accepted30: 4, pending: 3 },
  reports: { pending: 0, oldestPendingAt: null },
  ops: { lastRun: { runOn: "2026-12-14", finishedAt: now.toISOString(), failedSteps: [] }, errors24h: 2, feedback7d: 1 },
  feedback: [{ message: "Nem jön a levél", pagePath: "/", userEmail: "anna.kiss@pelda.hu", createdAt: now.toISOString() }],
}
const counts: WeeklyCounts = {
  users: { thisWeek: 9, lastWeek: 4 },
  boats: { thisWeek: 2, lastWeek: 2 },
  members: { thisWeek: 5, lastWeek: 1 },
  events: { thisWeek: 8, lastWeek: 0 },
  listings: { thisWeek: 1, lastWeek: 3 },
  applications: { thisWeek: 4, lastWeek: 2 },
}

describe("weekly report", () => {
  it("goes out on Mondays, Budapest date", () => {
    expect(isWeeklyReportDay("2026-12-14")).toBe(true)
    expect(isWeeklyReportDay("2026-12-13")).toBe(false)
    expect(isWeeklyReportDay("2026-12-15")).toBe(false)
  })

  it("gives Claude only totals, never the feedback text or anyone's address", () => {
    const prompt = weeklyPrompt(weeklyFacts(stats, counts, now))
    expect(prompt).toContain('"új regisztráció": 9')
    expect(prompt).toContain('"időszak": "2026-12-07 – 2026-12-13"')
    expect(prompt).not.toContain("pelda.hu")
    expect(prompt).not.toContain("Nem jön a levél")
  })

  it("lists the week against the previous one, with Claude's notes on top when there are any", () => {
    const facts = weeklyFacts(stats, counts, now)
    const withAi = renderWeeklyReport(facts, counts, "A hét röviden\nJó hét volt.")
    expect(withAi.text.split("\n\n").slice(0, 3)).toEqual(["Claude értékelése", "A hét röviden\nJó hét volt.", "A hét számai (2026-12-07 – 2026-12-13)"])
    expect(withAi.text).toContain("Új regisztráció: 9 · előző héten 4")
    expect(withAi.text).toContain("Új hajó: 2 · ugyanannyi, mint előző héten")
    expect(withAi.html).toContain("személyes adatot nem kapott")

    const withoutAi = renderWeeklyReport(facts, counts, null)
    expect(withoutAi.text.startsWith("A hét számai")).toBe(true)
    expect(withoutAi.html).not.toContain("Claude")
  })

  it("escapes Claude's text in the HTML", () => {
    const { html } = renderWeeklyReport(weeklyFacts(stats, counts, now), counts, "<script>x</script>")
    expect(html).not.toContain("<script>")
  })

  it("names the week's main numbers in the subject", () => {
    expect(weeklySubject(counts)).toBe("Matrózkereső heti jelentés: 9 új regisztráció, 2 új hajó, 1 új hirdetés")
  })
})
