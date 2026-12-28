"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { effectiveSpeed, heroScale, parallaxOffset, round2 } from "./math";
import { useMotionFrame } from "./MotionRoot";

// Bloc décalé selon sa distance au centre de la fenêtre, ou zoomé selon le
// défilement de la page (specs/06 §4.4).

export interface ParallaxProps {
  speed?: number;
  zoom?: { from: number; to: number; overVh: number };
  as?: ElementType;
  className?: string;
  children?: ReactNode;
}

export function Parallax({ speed, zoom, as: Tag = "div", className, children }: ParallaxProps) {
  const ref = useRef<HTMLElement>(null);
  const state = useRef({ center: 0, applied: 0 });

  useMotionFrame({
    read(m) {
      const el = ref.current;
      if (!el || speed === undefined) return;
      const rect = el.getBoundingClientRect();
      // Le décalage déjà posé est retiré pour mesurer la place d'origine.
      state.current.center = rect.top + m.lag - state.current.applied + rect.height / 2;
    },
    write(m) {
      const el = ref.current;
      if (!el) return;
      const parts: string[] = [];
      if (speed !== undefined) {
        const y = round2(parallaxOffset(state.current.center, 0, m.viewportH, effectiveSpeed(speed, m.viewportW)));
        state.current.applied = y;
        parts.push(`translate3d(0, ${y}px, 0)`);
      }
      if (zoom) {
        parts.push(`scale(${round2(heroScale(m.scrollY, m.viewportH, zoom.from, zoom.to, zoom.overVh))})`);
      }
      el.style.transform = parts.join(" ");
    },
    reset() {
      state.current.applied = 0;
      if (ref.current) ref.current.style.transform = "";
    },
  });

  return (
    <Tag ref={ref} className={className} style={{ willChange: "transform" }}>
      {children}
    </Tag>
  );
}
