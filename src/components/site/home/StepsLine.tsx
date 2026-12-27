"use client";

import { useRef } from "react";
import { enterProgress, round2 } from "@/components/motion/math";
import { useMotionFrame } from "@/components/motion/MotionRoot";

// Filet or rose qui s'étire de gauche à droite à l'entrée de la scène des
// étapes : scaleX(enterProgress(…)), jamais la largeur (specs/06 §5, §11).
// Sans mouvement, le filet est entier.

export function StepsLine() {
  const ref = useRef<HTMLDivElement>(null);
  const top = useRef(0);

  useMotionFrame({
    read() {
      if (ref.current) top.current = ref.current.getBoundingClientRect().top;
    },
    write(m) {
      if (ref.current) ref.current.style.transform = `scaleX(${round2(enterProgress(top.current, m.viewportH))})`;
    },
    reset() {
      if (ref.current) ref.current.style.transform = "";
    },
  });

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="h-px w-full origin-left bg-rose [[data-motion=on]_&]:scale-x-0"
    />
  );
}
