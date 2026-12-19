import { SiteFooter } from "@/components/site-footer"
import { GROUPS, START } from "./help-content"

export const metadata = {
  title: "Súgó | Matrózkereső",
  description: "Segítség a Matrózkereső használatához: csapat és események szervezése, meghívás, jelentkezés szabad helyre, levelek.",
}

export default function SugoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-secondary/60">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Súgó</h1>
          <p className="mt-1 text-muted-foreground">Hogyan kezdj hozzá, és mit merre találsz.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {START.map((card) => (
            <section key={card.title} aria-label={card.title} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-lg font-bold">{card.title}</h2>
              <ol className="mt-3 flex flex-col gap-3">
                {card.steps.map((step, index) => (
                  <li key={step} className="flex gap-3 text-[15px] leading-relaxed">
                    <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-ink">{index + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>

        {GROUPS.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-cim`} className="scroll-mt-20">
            <h2 id={`${group.id}-cim`} className="text-xl font-bold tracking-tight">{group.title}</h2>
            <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-card">
              {group.questions.map((item) => (
                <details key={item.question} data-hide-in-app={item.hideInApp || undefined} className="group border-b border-border/70 last:border-b-0">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 font-semibold outline-none transition-colors hover:bg-secondary/60 focus-visible:bg-secondary [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <span aria-hidden="true" className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-prose px-5 pb-4 text-[15px] leading-relaxed text-foreground/85">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <section aria-labelledby="sugo-kapcsolat" className="rounded-2xl bg-brand-soft px-5 py-4 text-brand-ink">
          <h2 id="sugo-kapcsolat" className="font-semibold">Nem találtad meg a választ?</h2>
          <p className="mt-1 text-[15px]">
            Írj nekünk: <a href="mailto:matrozkereso@gmail.com" className="font-semibold underline underline-offset-4">matrozkereso@gmail.com</a>
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
