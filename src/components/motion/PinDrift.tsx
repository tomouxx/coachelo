"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { clamp01, round2 } from "./math";
import { useSceneProgress } from "./PinnedScene";

// Contenu d'une scène épinglée qui s'élève et s'efface quand la scène
// approche de sa fin (specs/06 §4.4). Sans mouvement, il reste en place.

/** Part de la scène à partir de laquelle le contenu commence à partir. */
const FROM = 0.5;
const RISE_PX = 64;
const FADE_TO = 0.15;

export function PinDrift({ children, className }: { children: ReactNode; className?: string }) {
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
      const t = clamp01((progress - FROM) / (1 - FROM));
      el.style.opacity = String(round2(1 - t * (1 - FADE_TO)));
      el.style.transform = `translate3d(0, ${round2(-t * RISE_PX)}px, 0)`;
    });
  }, [scene]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
