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

/** Sujet du formulaire de contact pour demander l'appel découverte. */
export const DISCOVERY_TOPIC = "Appel découverte";

/** Formulaire de contact, sujet « Appel découverte » déjà choisi. */
export const DISCOVERY_CONTACT_HREF = `/contact?sujet=${encodeURIComponent(DISCOVERY_TOPIC)}#ecrire`;

/**
 * Lien de l'appel découverte : `/reservation?formule=<id>` quand une formule
 * d'appel est réservable en ligne, sinon le formulaire de contact avec le sujet
 * déjà choisi. Le bouton ne mène donc jamais à un parcours sans appel.
 */
export function discoveryHref(families: FamilyView[]): string {
  const formula = findDiscoveryFormula(families);
  return formula ? `/reservation?formule=${encodeURIComponent(formula.id)}` : DISCOVERY_CONTACT_HREF;
}

/** Sujets du formulaire de contact, « Appel découverte » en tête s'il n'y figure pas déjà. */
export function withDiscoveryTopic(topics: string[]): string[] {
  const wanted = plainText(DISCOVERY_TOPIC);
  return topics.some((t) => plainText(t) === wanted) ? topics : [DISCOVERY_TOPIC, ...topics];
}
