import type { ReactNode } from "react";

// Petits éléments communs aux scènes de l'accueil.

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
