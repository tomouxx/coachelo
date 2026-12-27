import type { ReactNode } from "react";

// Petits éléments communs aux scènes de l'accueil.

/** Titre à mot d'accent : les deux réglages joints par une espace, l'accent en `<em>` (specs/06 §11). */
export function AccentTitle({ title, accent }: { title: string; accent: string }) {
  if (!accent) return <>{title}</>;
  return (
    <>
      {title} <em>{accent}</em>
    </>
  );
}

/** Sur-titre au jeton `label`, en `terracotta-deep` sur fond clair, `rose-light` sur fond sombre. */
export function Eyebrow({ children, tone = "light", className }: { children: ReactNode; tone?: "light" | "dark"; className?: string }) {
  if (!children) return null;
  const color = tone === "dark" ? "text-rose-light" : "text-terracotta-deep";
  return <p className={`type-label ${color} ${className ?? ""}`}>{children}</p>;
}

/** Texte long d'un réglage : un paragraphe par ligne non vide. */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.split("\n").map((p) => p.trim()).filter(Boolean);
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={i} className={className}>
          {p}
        </p>
      ))}
    </>
  );
}

/**
 * Classes d'une `PinnedScene` dont le contenu peut dépasser la hauteur de
 * l'écran (petit téléphone) : l'enfant collant garde au moins 100vh mais
 * grandit avec son contenu au lieu de le couper.
 */
export const PIN_FIT = "[&>.motion-pin-sticky]:h-auto [&>.motion-pin-sticky]:min-h-screen";

/** Contenu d'une scène épinglée : plein écran sous [data-motion="on"], hauteur naturelle sinon. */
export const PIN_SCREEN = "[[data-motion=on]_&]:min-h-screen";
