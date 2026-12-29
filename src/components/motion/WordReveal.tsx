"use client";

import { useEffect, useRef, type ElementType } from "react";
import { revealedCount } from "./math";
import { useSceneProgress } from "./ScrollScene";
import { plainText, revealWords } from "./words";

// Phrase révélée mot à mot selon la progression de sa scène (specs/06 §4.4).
// Les derniers mots apparus passent en couleur avant de prendre leur teinte
// définitive, et les mots d'accent (voir words.ts) restent en couleur. Le texte
// complet reste lisible par les lecteurs d'écran grâce à une copie `sr-only` :
// `aria-label` n'est pas lu sur un `span` ou un `p`.

export interface WordRevealProps {
  text: string;
  as?: ElementType;
  className?: string;
}

/** Nombre de mots, derrière le dernier apparu, encore en couleur. */
const FRESH = 3;

function stateOf(i: number, shown: number, done: boolean): "hidden" | "fresh" | "shown" {
  if (i > shown) return "hidden";
  return !done && i > shown - FRESH ? "fresh" : "shown";
}

export function WordReveal({ text, as: Tag = "span", className }: WordRevealProps) {
  const scene = useSceneProgress();
  const ref = useRef<HTMLElement>(null);
  const words = revealWords(text);

  useEffect(() => {
    if (!scene) return;
    return scene.subscribe((progress) => {
      const spans = ref.current?.querySelectorAll<HTMLElement>("[data-word]");
      if (!spans) return;
      const shown = progress === null ? 0 : revealedCount(progress, spans.length);
      spans.forEach((span, i) => {
        if (progress === null) {
          delete span.dataset.state;
          return;
        }
        const state = stateOf(i, shown, progress >= 1);
        if (span.dataset.state !== state) span.dataset.state = state;
      });
    });
  }, [scene]);

  return (
    <Tag ref={ref} className={className}>
      <span className="sr-only">{plainText(text)}</span>
      {words.map((word, i) => (
        <span key={i}>
          <span data-word="" data-accent={word.accent ? "" : undefined} aria-hidden="true" className="motion-word">
            {word.text}
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
