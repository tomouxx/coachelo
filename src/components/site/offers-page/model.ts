import { currentPrice, isLaunchPeriod } from "@/lib/catalog/pricing";
import type { FamilyView, PricingContext } from "@/lib/catalog/types";
import { formatDay } from "@/lib/time/zurich";
import type { FamilyTab } from "@/components/offers/FamilyTabs";

// Calculs purs des pages Offres et détail d'une famille (specs/06 §6.1, §6.2).

const DISCOVERY_LABEL = "appel découverte";

/** Familles de type FAMILY, déjà filtrées et triées par getCatalog. */
export function offerFamilies(families: FamilyView[]): FamilyView[] {
  return families.filter((f) => f.kind === "FAMILY");
}

/** Familles de type CARTE (liste à la carte de /offres). */
export function carteFamilies(families: FamilyView[]): FamilyView[] {
  return families.filter((f) => f.kind === "CARTE");
}

/**
 * Réservation de l'appel découverte (specs/06 §6.5) : la formule d'une famille
 * CARTE dont le libellé commence par « Appel découverte », réservable. Sans
 * elle, la réservation sans présélection.
 */
export function discoveryHref(families: FamilyView[]): string {
  for (const family of carteFamilies(families)) {
    for (const offer of family.offers) {
      const formula = offer.formulas.find(
        (f) => f.bookingMode !== "NONE" && f.label.trim().toLowerCase().startsWith(DISCOVERY_LABEL),
      );
      if (formula) return `/reservation?formule=${encodeURIComponent(formula.id)}`;
    }
  }
  return "/reservation";
}

/** Onglets d'ancre de /offres : une famille par lien, puis la liste à la carte. */
export function anchorTabs(families: FamilyView[], carteLabel: string): FamilyTab[] {
  const tabs = offerFamilies(families).map((f) => ({ href: `#${f.slug}`, label: f.name }));
  if (carteFamilies(families).length > 0) tabs.push({ href: "#a-la-carte", label: carteLabel });
  return tabs;
}

export function familyHref(slug: string): string {
  return `/offres/${slug}`;
}

/** Onglets de page du détail d'une famille. */
export function pageTabs(families: FamilyView[]): FamilyTab[] {
  return offerFamilies(families).map((f) => ({ href: familyHref(f.slug), label: f.name }));
}

/**
 * Note de lancement d'une famille (`offers.launchNote`), `{date}` écrit en
 * toutes lettres. Rendue seulement quand une formule de la famille affiche un
 * prix barré (specs/03 §4, RA-05) : sans écart de prix, aucune mention.
 */
export function launchNote(template: string, family: FamilyView, pricing: PricingContext): string | null {
  const text = template.trim();
  if (!text || !isLaunchPeriod(pricing)) return null;
  const struck = family.offers.some((o) => o.formulas.some((f) => currentPrice(f, pricing).strikeText !== null));
  if (!struck) return null;
  return text.replaceAll("{date}", formatDay(pricing.launchUntil, "short"));
}

/** Passerelle vers Hybride (specs/06 §6.2, bloc 4). */
export function bridgeFamily(current: FamilyView, families: FamilyView[]): FamilyView | null {
  if (current.slug === "hybride") return null;
  return offerFamilies(families).find((f) => f.slug === "hybride") ?? null;
}
