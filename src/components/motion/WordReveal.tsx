"use client";

import { useEffect, useRef, type ElementType } from "react";
import { revealedCount } from "./math";
import { useSceneProgress } from "./PinnedScene";

// Phrase révélée mot à mot selon la progression de la scène épinglée
// (specs/06 §4.4). Le texte complet reste lisible par les lecteurs d'écran
// grâce à une copie `sr-only` : `aria-label` n'est pas lu sur un `span` ou un `p`.

export interface WordRevealProps {
  text: string;
  as?: ElementType;
  className?: string;
}

export function WordReveal({ text, as: Tag = "span", className }: WordRevealProps) {
  const scene = useSceneProgress();
  const ref = useRef<HTMLElement>(null);
  const words = text.split(/\s+/).filter(Boolean);

  useEffect(() => {
    if (!scene) return;
    return scene.subscribe((progress) => {
      const spans = ref.current?.querySelectorAll<HTMLElement>("[data-word]");
      if (!spans) return;
      const shown = progress === null ? 0 : revealedCount(progress, spans.length);
      spans.forEach((span, i) => {
        span.style.opacity = progress === null ? "" : i <= shown ? "1" : "0.2";
      });
    });
  }, [scene]);

  return (
    <Tag ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      {words.map((word, i) => (
        <span key={i}>
          <span data-word="" aria-hidden="true" className="motion-word">
            {word}
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
