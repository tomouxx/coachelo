"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { clamp01, easeOutCubic, round2 } from "./math";
import { useSceneProgress } from "./ScrollScene";

// Bloc qui arrive de loin pendant que sa scène avance : il glisse depuis un
// côté, pivote et s'éclaircit, puis se pose (specs/06 §4.4). Le décalage de
// départ est donné en pourcentage de la taille du bloc, pour qu'il parte de
// hors de l'écran quelle que soit sa largeur. Sans mouvement, le bloc est posé.

export interface SceneMoveProps {
  children: ReactNode;
  className?: string;
  /** Décalage horizontal de départ, en % de la largeur du bloc. Négatif : depuis la gauche. */
  x?: number;
  /** Décalage vertical de départ, en % de la hauteur du bloc. */
  y?: number;
  /** Angle de départ puis angle au repos, en degrés. */
  rotate?: [number, number];
  /** Part de la progression de la scène sur laquelle le bloc se déplace. */
  range?: [number, number];
}

/** Part du trajet au bout de laquelle le bloc est entièrement opaque. */
const OPAQUE_AT = 0.45;

export function SceneMove({ children, className = "", x = 0, y = 0, rotate = [0, 0], range = [0, 1] }: SceneMoveProps) {
  const scene = useSceneProgress();
  const ref = useRef<HTMLDivElement>(null);
  const [start, end] = range;
  const [angleFrom, angleTo] = rotate;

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
      const linear = clamp01((progress - start) / (end - start));
      const rest = 1 - easeOutCubic(linear);
      const angle = angleTo + (angleFrom - angleTo) * rest;
      el.style.opacity = String(round2(clamp01(linear / OPAQUE_AT)));
      el.style.transform = `translate3d(${round2(x * rest)}%, ${round2(y * rest)}%, 0) rotate(${round2(angle)}deg)`;
    });
  }, [scene, x, y, start, end, angleFrom, angleTo]);

  return (
    <div
      ref={ref}
      className={`[[data-motion=on]_&]:opacity-0 ${className}`}
      style={{ transform: `rotate(${angleTo}deg)`, willChange: "transform, opacity" }}
    >
      {children}
    </div>
  );
}
