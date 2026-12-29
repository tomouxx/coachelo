// Découpe d'une phrase en mots pour `WordReveal` (specs/06 §4.4). Les mots
// entourés d'astérisques sont des mots d'accent, écrits en couleur :
// « Je t'apprends à *écouter ton corps* ». Sans astérisque, la fin de la
// phrase (après la dernière virgule) prend l'accent, comme la fin des titres.

export interface RevealWord {
  text: string;
  accent: boolean;
}

/** Au-delà de ce nombre de mots, la fin de phrase est trop longue pour un accent. */
const MAX_AUTO_ACCENT = 6;

/** Texte sans les astérisques, espaces réduits : celui que lisent les lecteurs d'écran. */
export function plainText(text: string): string {
  return text.replace(/\*/g, "").split(/\s+/).filter(Boolean).join(" ");
}

export function revealWords(text: string): RevealWord[] {
  if (text.includes("*")) {
    return text.split("*").flatMap((part, i) =>
      part.split(/\s+/).filter(Boolean).map((word) => ({ text: word, accent: i % 2 === 1 })),
    );
  }
  const words = text.split(/\s+/).filter(Boolean);
  const lastComma = words.findLastIndex((w, i) => i < words.length - 1 && w.endsWith(","));
  const tail = lastComma === -1 ? 0 : words.length - 1 - lastComma;
  const accentFrom = tail > 0 && tail <= MAX_AUTO_ACCENT ? lastComma + 1 : words.length;
  return words.map((word, i) => ({ text: word, accent: i >= accentFrom }));
}
