import { isValidElement, type ReactNode } from "react"
import { GROUPS, START } from "@/app/sugo/help-content"
import { getAppBaseUrl } from "@/lib/email-html"

// A Súgó sima szövegként, az ügyfélszolgálati agentnek (lib/support-agent.ts): a linkek teljes címmel, hogy a válaszban
// is megadhassa őket.
function toText(node: ReactNode, baseUrl: string): string {
  if (node == null || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map((child) => toText(child, baseUrl)).join("")
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode; href?: unknown }
    const inner = toText(props.children, baseUrl)
    return typeof props.href === "string" ? `${inner} (${props.href.startsWith("/") ? baseUrl + props.href : props.href})` : inner
  }
  return ""
}

export function helpText(baseUrl = getAppBaseUrl()) {
  const start = START.map((card) => `${card.title}:\n${card.steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}`)
  const groups = GROUPS.map((group) => [
    `## ${group.title}`,
    ...group.questions.map((item) => `K: ${item.question}\nV: ${toText(item.answer, baseUrl)}`),
  ].join("\n\n"))
  return [`## Első lépések\n\n${start.join("\n\n")}`, ...groups].join("\n\n")
}
