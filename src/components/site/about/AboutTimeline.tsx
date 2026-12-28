import type { Settings } from "@/lib/settings/types";
import { RevealLine } from "@/components/motion/RevealLine";

// Parcours en quatre étapes : titre collant à gauche, texte à droite
// (specs/06 §6.3, bloc 2).

const STEPS = [1, 2, 3, 4] as const;

export function AboutTimeline({ settings }: { settings: Settings }) {
  const steps = STEPS.map((n) => ({
    n,
    title: settings[`about.timeline.step${n}Title`] ?? "",
    text: settings[`about.timeline.step${n}Text`] ?? "",
  })).filter((s) => s.title || s.text);
  if (steps.length === 0) return null;

  return (
    <section aria-labelledby="parcours" className="bg-nude py-20 lg:py-32">
      <div className="container-site">
        <h2 id="parcours" className="type-h2">
          Mon parcours
        </h2>
        <div className="relative mt-12 pl-8 lg:mt-16 lg:pl-12">
          <RevealLine axis="y" className="absolute bottom-0 left-0 top-0 w-px" />
          <ol>
            {steps.map((s) => (
              <li key={s.n} className="grid gap-4 pb-16 last:pb-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
                <div className="lg:sticky lg:top-24 lg:self-start">
                  <p className="type-label text-terracotta-deep">{String(s.n).padStart(2, "0")}</p>
                  <h3 className="type-h3 mt-2">{s.title}</h3>
                </div>
                {s.text && <p className="type-body-lg text-long text-ink/80">{s.text}</p>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
