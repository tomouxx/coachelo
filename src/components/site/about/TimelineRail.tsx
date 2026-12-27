"use client";

import { useRef } from "react";
import { enterProgress, round2 } from "@/components/motion/math";
import { useMotionFrame } from "@/components/motion/MotionRoot";

// Filet vertical du parcours, étiré par scaleY(enterProgress) à l'entrée du
// bloc dans la fenêtre (specs/06 §6.3). Sans mouvement, il reste entier.

export function TimelineRail() {
  const ref = useRef<HTMLSpanElement>(null);
  const top = useRef(0);

  useMotionFrame({
    read() {
      const parent = ref.current?.parentElement;
      if (parent) top.current = parent.getBoundingClientRect().top;
    },
    write(m) {
      if (ref.current) ref.current.style.transform = `scaleY(${round2(enterProgress(top.current, m.viewportH))})`;
    },
    reset() {
      if (ref.current) ref.current.style.transform = "";
    },
  });

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="absolute bottom-0 left-0 top-0 w-px origin-top bg-rose"
      style={{ willChange: "transform" }}
    />
  );
}
