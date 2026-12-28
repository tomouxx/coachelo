import { RevealBlock } from "@/components/motion/RevealBlock";
import type { FaqItem } from "@/lib/richtext/schema";

// Scène 9, questions fréquentes (specs/06 §5) : <details> natifs, activables
// au clavier. La liste monte à son entrée dans la fenêtre.

export function FaqScene({ title, items }: { title: string; items: FaqItem[] }) {
  if (items.length === 0) return null;
  return (
    <section id="faq" className="bg-nude py-24 text-ink lg:py-32">
      <div className="container-site max-w-3xl">
        <h2 className="type-h2 text-center">{title}</h2>
        <RevealBlock from="left" className="mt-12">
          <div className="divide-y divide-ink/15 border-y border-ink/15">
          {items.map((item, i) => (
            <details key={i} className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-6 py-6 [&::-webkit-details-marker]:hidden">
                <span className="type-h4">{item.q}</span>
                <span
                  aria-hidden="true"
                  className="text-2xl leading-none text-terracotta-deep transition-transform duration-200 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="text-long pb-6 text-ink/80">{item.a}</p>
            </details>
          ))}
          </div>
        </RevealBlock>
      </div>
    </section>
  );
}
