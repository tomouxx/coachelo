import { RevealBlock, type RevealFrom } from "@/components/motion/RevealBlock";
import { StepHighlight } from "@/components/motion/StepHighlight";
import { stepNumber, type Step } from "./content";

// Étapes de la méthode nutrition, mises en avant une à une par StepHighlight
// (specs/06 §5) et arrivant chacune d'un côté. Les étapes suivant la première
// partent atténuées quand le mouvement est actif.

const FROM: RevealFrom[] = ["left", "bottom", "right"];

export function NutritionSteps({ steps }: { steps: Step[] }) {
  return (
    <StepHighlight className="grid gap-3 md:grid-cols-3 md:gap-6">
      {steps.map((step, i) => (
        <li
          key={i}
          data-step=""
          className={`transition-opacity duration-500 ${i > 0 ? "[[data-motion=on]_&]:opacity-60" : ""}`}
        >
          <RevealBlock from={FROM[i % FROM.length]} distance={120} className="h-full" innerClassName="h-full">
            <div className="h-full rounded-card border border-ivory/15 bg-ink/40 p-5 md:p-6 lg:p-8">
              <div className="flex items-baseline gap-3 md:block">
                <p className="type-label text-rose-light">{stepNumber(i)}</p>
                <h3 className="type-h4 md:mt-3">{step.title}</h3>
              </div>
              {step.text && <p className="type-small mt-2 text-ivory/80 md:mt-3">{step.text}</p>}
            </div>
          </RevealBlock>
        </li>
      ))}
    </StepHighlight>
  );
}
