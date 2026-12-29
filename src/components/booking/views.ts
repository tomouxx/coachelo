import type { FormulaView, OfferView } from "@/lib/catalog/types";

// Ce que le parcours de réservation montre d'abord (specs/04 §5) : une ou deux
// formules par offre plutôt que toutes, et des créneaux à la demi-heure rangés par
// moment de la journée. Fonctions pures, sans accès au DOM.

export interface TimedSlot {
  startMin: number;
  label: string;
}

/** Pas d'affichage des créneaux, en minutes. La grille de réservation reste au quart d'heure. */
export const DISPLAY_STEP_MIN = 30;

const NOON = 12 * 60;
const EVENING = 18 * 60;

/**
 * Créneaux à proposer : ceux qui tombent sur l'heure ou la demi-heure. S'il
 * n'y en a aucun ce jour-là, tous les créneaux libres, pour ne jamais cacher
 * une journée où l'on peut encore réserver.
 */
export function displaySlots<T extends TimedSlot>(slots: readonly T[]): T[] {
  const round = slots.filter((s) => s.startMin % DISPLAY_STEP_MIN === 0);
  return round.length > 0 ? round : [...slots];
}

export interface SlotGroup<T extends TimedSlot> {
  title: string;
  slots: T[];
}

/** Créneaux rangés en matin, après-midi et soir, groupes vides retirés. */
export function groupSlots<T extends TimedSlot>(slots: readonly T[]): SlotGroup<T>[] {
  const groups: SlotGroup<T>[] = [
    { title: "Matin", slots: slots.filter((s) => s.startMin < NOON) },
    { title: "Après-midi", slots: slots.filter((s) => s.startMin >= NOON && s.startMin < EVENING) },
    { title: "Soir", slots: slots.filter((s) => s.startMin >= EVENING) },
  ];
  return groups.filter((g) => g.slots.length > 0);
}

/**
 * Vrai pour une formule offerte : montant nul, ou prix écrit en toutes lettres
 * (« Offerte », « Offert ») comme le fait le catalogue pour les séances d'essai.
 */
export function isFreePrice(price: { amountCents: number | null; text: string }): boolean {
  if (price.amountCents !== null) return price.amountCents === 0;
  return /^offert/i.test(price.text.trim());
}

export interface OfferChoices {
  /**
   * Formules montrées d'emblée : celles qui sont offertes (la séance d'essai est
   * la première marche), puis celle mise en avant dans le back-office. Sans
   * l'une ni l'autre, la première de l'offre.
   */
  shown: FormulaView[];
  /** Les autres formules de l'offre, repliées tant qu'on ne les demande pas. */
  others: FormulaView[];
}

/** Formules montrées d'abord et formules repliées d'une offre, ou `null` sans formule réservable. */
export function offerChoices(
  offer: Pick<OfferView, "formulas" | "featuredFormula">,
  isFree: (formula: FormulaView) => boolean,
): OfferChoices | null {
  if (offer.formulas.length === 0) return null;
  const free = offer.formulas.filter(isFree);
  const featured = offer.formulas.find((f) => f.id === offer.featuredFormula?.id);
  const shown = featured && !free.includes(featured) ? [...free, featured] : free;
  if (shown.length === 0) shown.push(offer.formulas[0]);
  return { shown, others: offer.formulas.filter((f) => !shown.includes(f)) };
}

/** « Voir l'autre formule » ou « Voir les 3 autres formules ». */
export function othersLabel(count: number): string {
  return count === 1 ? "Voir l'autre formule" : `Voir les ${count} autres formules`;
}
