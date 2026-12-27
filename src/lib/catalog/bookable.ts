import type { FamilyView, FormulaView } from "./types";
import { plainText } from "@/lib/utils";

// Formules réservables en ligne (specs/04 §5) et formule de l'appel
// découverte (specs/06 §6.5). Seule source de la règle pour les pages
// publiques et le parcours de réservation.

const DISCOVERY_LABEL = "appel decouverte";

function isBookable(f: FormulaView): boolean {
  if (f.bookingMode === "REQUEST") return true;
  return f.bookingMode === "SLOT" && f.durationMin !== null && f.durationMin > 0;
}

/** Vue publique du catalogue sans les formules NONE ni les formules SLOT sans durée. */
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

/**
 * Formule de l'appel découverte : la première formule SLOT réservable, toutes
 * familles confondues, dont le libellé commence par « Appel découverte »
 * (casse et accents ignorés). Aucune donnée ne la désigne autrement.
 */
export function findDiscoveryFormula(families: FamilyView[]): FormulaView | null {
  for (const family of bookableFamilies(families)) {
    for (const offer of family.offers) {
      const found = offer.formulas.find(
        (f) => f.bookingMode === "SLOT" && plainText(f.label).startsWith(DISCOVERY_LABEL),
      );
      if (found) return found;
    }
  }
  return null;
}

/** Lien de l'appel découverte : `/reservation?formule=<id>`, sinon `/reservation`. */
export function discoveryHref(families: FamilyView[]): string {
  const formula = findDiscoveryFormula(families);
  return formula ? `/reservation?formule=${encodeURIComponent(formula.id)}` : "/reservation";
}
