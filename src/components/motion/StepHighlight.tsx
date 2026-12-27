"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { activeIndex } from "./math";
import { useSceneProgress } from "./PinnedScene";

// Liste d'étapes d'une scène épinglée : l'élément [data-step] d'indice i est
// pleinement visible quand i <= activeIndex(progression, nombre d'étapes),
// atténué à 0,6 sinon (specs/06 §5). Sans mouvement, l'opacité posée est
// retirée. L'état initial vient des classes des étapes.

export function StepHighlight({ className, children }: { className?: string; children: ReactNode }) {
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
    <ol ref={ref} className={className}>
      {children}
    </ol>
  );
}
