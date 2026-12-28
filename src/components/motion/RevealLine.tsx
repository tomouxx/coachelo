"use client";

import { useRef } from "react";
import { enterProgress, round2 } from "./math";
import { useMotionFrame } from "./MotionRoot";

// Filet qui s'étire à l'entrée de son bloc dans la fenêtre :
// scaleX ou scaleY(enterProgress(…)), jamais la largeur ni la hauteur
// (specs/06 §5, §6.3, §11). Il part replié quand le mouvement est actif et
// reste entier sans mouvement. Le transform garde le bord haut de l'élément,
// que read() mesure.

const AXIS = {
  x: { scale: "scaleX", initial: "origin-left [[data-motion=on]_&]:scale-x-0" },
  y: { scale: "scaleY", initial: "origin-top [[data-motion=on]_&]:scale-y-0" },
} as const;

export function RevealLine({ axis, className = "" }: { axis: "x" | "y"; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const top = useRef(0);
  const { scale, initial } = AXIS[axis];

  useMotionFrame({
    read(m) {
      if (ref.current) top.current = ref.current.getBoundingClientRect().top + m.lag;
    },
    write(m) {
      if (ref.current) ref.current.style.transform = `${scale}(${round2(enterProgress(top.current, m.viewportH))})`;
    },
    reset() {
      if (ref.current) ref.current.style.transform = "";
    },
  });

  return <span ref={ref} aria-hidden="true" className={`block bg-rose ${initial} ${className}`} />;
}
