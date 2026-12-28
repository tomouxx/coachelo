import { parsePriceInput } from "@/lib/catalog/pricing";

// Saisie d'un prix en francs (specs/05 §4.3), commune aux écrans Offres et Tarifs.

export const PRICE_ERROR = "Montant invalide. Exemple : 1 200 ou 22,50.";

/** Centimes (`null` pour un champ vide), ou le message d'erreur du champ. */
export function parsePriceField(text: string): { cents: number | null } | { error: string } {
  try {
    return { cents: parsePriceInput(text) };
  } catch {
    return { error: PRICE_ERROR };
  }
}
