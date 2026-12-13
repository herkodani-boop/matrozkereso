import { escapeHtml, getAppBaseUrl } from "@/lib/email-html"
import { ATTENTION, button, card, INK, MUTED, paragraph, shell, type Letter } from "@/lib/mail-layout"
import { categoryLabel } from "@/lib/moderation-types"

// A moderálás levelei (lib/moderation.ts): az üzemeltetőnek egy gyanús tartalomról, és a szerzőnek, ha a hirdetését
// elrejtettük vagy a képét töröltük.

export const MODERATION_PATH = "/admin?terulet=moderalas"

const ACTION_TEXT: Record<string, string> = {
  held: "A hirdetést elrejtettük, amíg döntesz.",
  image_removed: "A képet töröltük.",
  none: "Semmit nem változtattunk rajta, csak jelezzük.",
}

export function renderModerationNotice({ kindLabel, content, verdict, action }: {
  kindLabel: string
  content: { title: string; text?: string; imageUrl?: string; link?: string }
  verdict: { categories: string[]; reason: string }
  action: string
}): Letter {
  const baseUrl = getAppBaseUrl()
  const categories = verdict.categories.map((category) => categoryLabel(category, Boolean(content.imageUrl))).join(", ") || "gyanús"
  const intro = `Claude gyanúsnak találta: ${kindLabel.toLocaleLowerCase("hu")} (${categories}).`
  const quote = content.text ? paragraph(escapeHtml(content.text), "margin-top:12px;padding:10px 12px;border-left:3px solid #b4c3cd;background:#f8fafc;white-space:pre-line") : ""
  return {
    subject: `Moderálás: ${kindLabel.toLocaleLowerCase("hu")} – ${content.title}`,
    html: shell({
      preheader: intro,
      cards: [
        card(
          paragraph(escapeHtml(intro), `margin-bottom:8px;font-size:16px;font-weight:700;color:${INK}`) +
            paragraph(escapeHtml(verdict.reason), `color:${MUTED}`) +
            quote +
            paragraph(escapeHtml(ACTION_TEXT[action] ?? ""), `margin-top:12px;font-weight:700;color:${ATTENTION}`) +
            `<div style="margin-top:16px">${button(`${baseUrl}${MODERATION_PATH}`, "Döntök róla", true)}</div>`,
        ),
      ],
      footer: "A végső döntés a tiéd: az admin oldal Moderálás részén.",
    }),
    text: [intro, verdict.reason, content.text ?? content.imageUrl ?? "", ACTION_TEXT[action] ?? "", `Döntök róla: ${baseUrl}${MODERATION_PATH}`].filter(Boolean).join("\n\n"),
  }
}

export function renderOwnerNotice({ kind, name, title, action }: { kind: string; name: string | null; title: string; action: string }): Letter {
  const greeting = name?.trim() ? `Szia ${name.trim().split(/\s+/).pop()}!` : "Szia!"
  const held = action === "held"
  const subject = held ? `A hirdetésedet ellenőrizzük: ${title}` : kind === "avatar" ? "A profilképedet töröltük" : `A hajód képét töröltük: ${title}`
  const body = held
    ? `Az automatikus ellenőrzés a(z) „${title}” hirdetésedben olyat talált, ami a szabályaink szerint gondot okozhat, ezért amíg átnézzük, nem látszik a Szabad helyek között. Általában egy napon belül döntünk; ha minden rendben, újra megjelenik.`
    : `Az automatikus ellenőrzés szerint a feltöltött kép nem felel meg a szabályainknak, ezért töröltük. Tölts fel helyette másikat, például a hajóról vagy magadról.`
  const help = "Ha szerinted tévedtünk, válaszolj erre a levélre."
  return {
    subject,
    html: shell({ preheader: body.slice(0, 90), cards: [card(paragraph(escapeHtml(greeting), `margin-bottom:8px;font-weight:700;color:${INK}`) + paragraph(escapeHtml(body)) + paragraph(escapeHtml(help), `margin-top:12px;color:${MUTED}`))], footer: "Matrózkereső" }),
    text: [greeting, body, help].join("\n\n"),
  }
}
