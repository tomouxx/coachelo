"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { round2 } from "./math";
import { useSceneProgress } from "./ScrollScene";

// Contenu qui s'élève et s'efface à mesure que sa scène avance
// (specs/06 §4.4) : le texte de l'ouverture, quand elle quitte l'écran. Sans
// mouvement, il reste en place.

const RISE_PX = 64;
const FADE_TO = 0.1;

export function SceneDrift({ children, className }: { children: ReactNode; className?: string }) {
  const scene = useSceneProgress();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scene) return;
    return scene.subscribe((progress) => {
      const el = ref.current;
      if (!el) return;
      if (progress === null) {
        el.style.opacity = "";
        el.style.transform = "";
        return;
      }
      el.style.opacity = String(round2(1 - progress * (1 - FADE_TO)));
      el.style.transform = `translate3d(0, ${round2(-progress * RISE_PX)}px, 0)`;
    });
  }, [scene]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
