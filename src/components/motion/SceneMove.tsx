"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { clamp01, easeOut, round2 } from "./math";
import { useSceneProgress } from "./ScrollScene";

// Bloc qui arrive de loin pendant que sa scène avance : il glisse depuis un
// côté, pivote et s'éclaircit, puis se pose (specs/06 §4.4). Le décalage de
// départ est donné en pourcentage de la taille du bloc, en largeurs de fenêtre,
// ou les deux : `xVw={-52}` le fait partir du bord de l'écran quelle que soit
// sa taille. Sans mouvement, le bloc est posé.

export interface SceneMoveProps {
  children: ReactNode;
  className?: string;
  /** Décalage horizontal de départ, en % de la largeur du bloc. Négatif : depuis la gauche. */
  x?: number;
  /** Décalage horizontal de départ ajouté au précédent, en % de la largeur de la fenêtre. */
  xVw?: number;
  /** Décalage vertical de départ, en % de la hauteur du bloc. */
  y?: number;
  /** Angle de départ puis angle au repos, en degrés. */
  rotate?: [number, number];
  /** Part de la progression de la scène sur laquelle le bloc se déplace. */
  range?: [number, number];
  /** Douceur de l'arrivée : 1 pour un trajet régulier, 3 (défaut) pour un départ vif et une pose lente. */
  power?: number;
}

/** Part du trajet au bout de laquelle le bloc est entièrement opaque. */
const OPAQUE_AT = 0.45;

export function SceneMove({
  children,
  className = "",
  x = 0,
  xVw = 0,
  y = 0,
  rotate = [0, 0],
  range = [0, 1],
  power = 3,
}: SceneMoveProps) {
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
      const rest = 1 - easeOut(linear, power);
      const angle = angleTo + (angleFrom - angleTo) * rest;
      el.style.opacity = String(round2(clamp01(linear / OPAQUE_AT)));
      const dx = xVw === 0 ? `${round2(x * rest)}%` : `calc(${round2(x * rest)}% + ${round2(xVw * rest)}vw)`;
      el.style.transform = `translate3d(${dx}, ${round2(y * rest)}%, 0) rotate(${round2(angle)}deg)`;
    });
  }, [scene, x, xVw, y, start, end, angleFrom, angleTo, power]);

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
