import { RevealBlock } from "@/components/motion/RevealBlock";
import { RevealLine } from "@/components/motion/RevealLine";
import type { Settings } from "@/lib/settings/types";
import { stepNumber, steps } from "./content";
import { Eyebrow } from "./parts";

// Scène 8, parcours (specs/06 §5) : quatre étapes numérotées sous un filet
// qui s'étire à l'entrée de la scène. Le titre puis les étapes montent l'un
// après l'autre.

/** Retard d'entrée d'une étape sur la précédente, en part de hauteur de fenêtre. */
const STAGGER = 0.06;

export function StepsScene({ s }: { s: Settings }) {
  return (
    <section id="parcours" className="bg-ivory py-24 text-ink lg:py-32">
      <div className="container-site">
        <RevealBlock as="header" className="text-center">
          <Eyebrow>{s["home.steps.eyebrow"]}</Eyebrow>
          <h2 className="type-h2 mt-4">{s["home.steps.title"]}</h2>
        </RevealBlock>
        <div className="mt-14 lg:mt-20">
          <RevealLine axis="x" className="h-px w-full" />
          <ol className="mt-8 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {steps(s, "home.steps", 4).map((step, i) => (
              <li key={i}>
                <RevealBlock start={0.92 - i * STAGGER}>
                  <p className="type-label text-terracotta-deep">{stepNumber(i)}</p>
                  <h3 className="type-h4 mt-3">{step.title}</h3>
                  {step.text && <p className="type-small mt-3 text-taupe">{step.text}</p>}
                </RevealBlock>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
