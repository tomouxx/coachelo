"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { effectiveSpeed, heroScale, parallaxOffset, round2, round4 } from "./math";
import { useMotionFrame } from "./MotionRoot";

// Bloc décalé selon sa distance au centre de la fenêtre, ou zoomé selon le
// défilement de la page (specs/06 §4.4).

const OFFSET_EPSILON_PX = 0.1;
const SCALE_EPSILON = 0.0002;

export interface ParallaxProps {
  speed?: number;
  zoom?: { from: number; to: number; overVh: number };
  as?: ElementType;
  className?: string;
  children?: ReactNode;
}

export function Parallax({ speed, zoom, as: Tag = "div", className, children }: ParallaxProps) {
  const ref = useRef<HTMLElement>(null);
  const state = useRef<{ center: number; y: number | null; scale: number | null }>({ center: 0, y: null, scale: null });

  useMotionFrame({
    read() {
      const el = ref.current;
      if (!el || speed === undefined) return;
      const rect = el.getBoundingClientRect();
      // Le décalage déjà posé est retiré pour mesurer la place d'origine.
      state.current.center = rect.top - (state.current.y ?? 0) + rect.height / 2;
    },
    write(m) {
      const el = ref.current;
      if (!el) return;
      const parts: string[] = [];
      const s = state.current;
      if (speed !== undefined) {
        const target = parallaxOffset(s.center, 0, m.viewportH, effectiveSpeed(speed, m.viewportW));
        // Première image : la valeur cible, sans transition depuis zéro.
        s.y = round2(s.y === null ? target : m.ease(s.y, target, OFFSET_EPSILON_PX));
        parts.push(`translate3d(0, ${s.y}px, 0)`);
      }
      if (zoom) {
        const target = heroScale(m.scrollY, m.viewportH, zoom.from, zoom.to, zoom.overVh);
        s.scale = s.scale === null ? target : m.ease(s.scale, target, SCALE_EPSILON);
        parts.push(`scale(${round4(s.scale)})`);
      }
      el.style.transform = parts.join(" ");
    },
    reset() {
      state.current.y = null;
      state.current.scale = null;
      if (ref.current) ref.current.style.transform = "";
    },
  });

  return (
    <Tag ref={ref} className={className} style={{ willChange: "transform" }}>
      {children}
    </Tag>
  );
}
