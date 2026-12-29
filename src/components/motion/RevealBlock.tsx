"use client";

import { useRef, type ReactNode } from "react";
import { enterProgress, round2 } from "./math";
import { useMotionFrame } from "./MotionRoot";

// Bloc qui entre dans la fenêtre en s'éclaircissant : par le bas, par la
// gauche, par la droite ou en grandissant (specs/06 §4.4). L'élément extérieur
// est mesuré et ne bouge pas, l'élément intérieur reçoit le transform : la
// mesure ne dépend donc pas du décalage en cours. Sans mouvement, le bloc
// reste entier et à sa place.

const RISE_PX = 32;
const SIDE_PX = 64;
/** Sous cette largeur, l'entrée latérale est raccourcie pour ne rien couper. */
const NARROW_PX = 768;
const SCALE_FROM = 0.92;
const SPAN = 0.3;

export type RevealFrom = "bottom" | "left" | "right" | "scale";

export interface RevealBlockProps {
  children: ReactNode;
  /** Balise de l'élément extérieur. */
  as?: "div" | "header";
  className?: string;
  /** Classes de l'élément intérieur, celui qui bouge (par exemple `h-full`). */
  innerClassName?: string;
  /** Part de la hauteur de fenêtre où l'entrée commence. Plus petit : plus tard. */
  start?: number;
  /** Côté d'où le bloc arrive. */
  from?: RevealFrom;
  /** Distance d'une entrée latérale, en px (64 par défaut, moitié moins sous 768 px). */
  distance?: number;
}

function transformAt(from: RevealFrom, rest: number, viewportW: number, distance: number): string {
  if (from === "scale") return `scale(${round2(1 - rest * (1 - SCALE_FROM))})`;
  if (from === "bottom") return `translate3d(0, ${round2(rest * RISE_PX)}px, 0)`;
  const reach = viewportW < NARROW_PX ? distance / 2 : distance;
  return `translate3d(${round2(rest * reach * (from === "left" ? -1 : 1))}px, 0, 0)`;
}

export function RevealBlock({
  children,
  as: Tag = "div",
  className,
  innerClassName = "",
  start = 0.92,
  from = "bottom",
  distance = SIDE_PX,
}: RevealBlockProps) {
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
      el.style.transform = transformAt(from, 1 - p, m.viewportW, distance);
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
      <div ref={inner} className={`[[data-motion=on]_&]:opacity-0 ${innerClassName}`}>
        {children}
      </div>
    </Tag>
  );
}
