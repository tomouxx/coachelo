// Formules proposées par le parcours (specs/04 §5) : la vue publique du
// catalogue, sans les formules NONE ni les formules SLOT sans durée.
import type { FamilyView, FormulaView } from "@/lib/catalog/types";

function isBookable(f: FormulaView): boolean {
  if (f.bookingMode === "REQUEST") return true;
  return f.bookingMode === "SLOT" && f.durationMin !== null && f.durationMin > 0;
}

export function bookableFamilies(families: FamilyView[]): FamilyView[] {
  return families
    .map((family) => ({
      ...family,
      offers: family.offers
        .map((offer) => ({ ...offer, formulas: offer.formulas.filter(isBookable) }))
        .filter((offer) => offer.formulas.length > 0),
    }))
    .filter((family) => family.offers.length > 0);
}

/** Formule de l'appel découverte : la première formule SLOT dont le libellé commence par « Appel découverte ». */
export function findDiscoveryFormula(families: FamilyView[]): FormulaView | null {
  for (const family of families) {
    for (const offer of family.offers) {
      const found = offer.formulas.find(
        (f) => f.bookingMode === "SLOT" && f.label.trim().toLowerCase().startsWith("appel découverte"),
      );
      if (found) return found;
    }
  }
  return null;
}
