"use client";

import { useRef, type ReactNode } from "react";
import { enterProgress, round2 } from "./math";
import { useMotionFrame } from "./MotionRoot";

// Bloc qui monte et s'éclaircit à son entrée dans la fenêtre (specs/06 §4.4).
// L'élément extérieur est mesuré et ne bouge pas, l'élément intérieur reçoit
// le transform : la mesure ne dépend donc pas du décalage en cours. Sans
// mouvement, le bloc reste entier et à sa place.

const RISE_PX = 32;
const SPAN = 0.3;

export interface RevealBlockProps {
  children: ReactNode;
  /** Balise de l'élément extérieur. */
  as?: "div" | "header";
  className?: string;
  /** Part de la hauteur de fenêtre où l'entrée commence. Plus petit : plus tard. */
  start?: number;
}

export function RevealBlock({ children, as: Tag = "div", className, start = 0.92 }: RevealBlockProps) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const top = useRef(0);
  const shown = useRef<number | null>(null);

  useMotionFrame({
    read() {
      if (outer.current) top.current = outer.current.getBoundingClientRect().top;
    },
    write(m) {
      const el = inner.current;
      if (!el) return;
      const target = enterProgress(top.current, m.viewportH, start, start - SPAN);
      const p = shown.current === null ? target : m.ease(shown.current, target, 0.0005);
      shown.current = p;
      el.style.opacity = String(round2(p));
      el.style.transform = `translateY(${round2((1 - p) * RISE_PX)}px)`;
    },
    reset() {
      shown.current = null;
      const el = inner.current;
      if (!el) return;
      el.style.opacity = "";
      el.style.transform = "";
    },
  });

  return (
    <Tag ref={outer} className={className}>
      <div ref={inner} className="[[data-motion=on]_&]:opacity-0">
        {children}
      </div>
    </Tag>
  );
}
