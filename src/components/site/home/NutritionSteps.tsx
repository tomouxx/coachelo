"use client";

import { useEffect, useRef } from "react";
import { activeIndex } from "@/components/motion/math";
import { useSceneProgress } from "@/components/motion/PinnedScene";
import { stepNumber, type Step } from "./content";

// Étapes de la méthode nutrition : l'étape i est pleinement visible quand
// i <= activeIndex(progression, 3), atténuée à 0,6 sinon (specs/06 §5).
// Sans mouvement, toutes les étapes restent à l'opacité 1.

export function NutritionSteps({ steps }: { steps: Step[] }) {
  const scene = useSceneProgress();
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (!scene) return;
    return scene.subscribe((progress) => {
      const items = ref.current?.querySelectorAll<HTMLElement>("[data-step]");
      if (!items) return;
      const active = progress === null ? 0 : activeIndex(progress, items.length);
      items.forEach((el, i) => {
        el.style.opacity = progress === null ? "" : i <= active ? "1" : "0.6";
      });
    });
  }, [scene]);

  return (
    <ol ref={ref} className="grid gap-3 md:grid-cols-3 md:gap-6">
      {steps.map((step, i) => (
        <li
          key={i}
          data-step=""
          className={`rounded-card border border-ivory/15 bg-ink/40 p-4 transition-opacity duration-500 md:p-6 lg:p-8 ${
            i > 0 ? "[[data-motion=on]_&]:opacity-60" : ""
          }`}
        >
          <div className="flex items-baseline gap-3 md:block">
            <p className="type-label text-rose-light">{stepNumber(i)}</p>
            <h3 className="type-h4 md:mt-3">{step.title}</h3>
          </div>
          {step.text && <p className="type-small mt-2 text-ivory/80 md:mt-3">{step.text}</p>}
        </li>
      ))}
    </ol>
  );
}
