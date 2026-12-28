import { entryPriceLabel } from "@/lib/catalog/pricing";
import type { Catalog, FamilyAccent } from "@/lib/catalog/types";
import { parseFaq, type FaqItem } from "@/lib/richtext/schema";
import { flag } from "@/lib/settings/store";
import type { Settings } from "@/lib/settings/types";

// Données de l'accueil tirées des réglages et du catalogue (specs/06 §5),
// sans accès à la base : les scènes les reçoivent déjà prêtes.

export interface FamilyCard {
  slug: string;
  name: string;
  tagline: string;
  accent: FamilyAccent;
  offerCount: string;
  entryPrice: string | null;
}

/** Familles visibles de type FAMILY, dans l'ordre du catalogue (règle 2). */
export function familyCards(catalog: Catalog): FamilyCard[] {
  return catalog.families
    .filter((f) => f.kind === "FAMILY" && f.visible)
    .map((f) => ({
      slug: f.slug,
      name: f.name,
      tagline: f.tagline,
      accent: f.accent,
      offerCount: f.offers.length > 1 ? `${f.offers.length} offres` : `${f.offers.length} offre`,
      entryPrice: entryPriceLabel(f, catalog.pricing),
    }));
}

/** Questions de la FAQ ; une valeur illisible donne une liste vide. */
export function faqItems(s: Settings): FaqItem[] {
  try {
    return parseFaq(s["home.faq.items"] ?? "");
  } catch {
    return [];
  }
}

export interface Step {
  title: string;
  text: string;
}

/** Étapes `<prefix>.step<n>Title` et `<prefix>.step<n>Text`, de 1 à `count`. */
export function steps(s: Settings, prefix: string, count: number): Step[] {
  return Array.from({ length: count }, (_, i) => ({
    title: s[`${prefix}.step${i + 1}Title`] ?? "",
    text: s[`${prefix}.step${i + 1}Text`] ?? "",
  }));
}

export interface TestimonialItem {
  id: string;
  name: string;
  program: string;
  quote: string;
}

/** La scène des témoignages n'existe que si la rubrique est active et non vide (règle 3). */
export function showTestimonials(s: Settings, items: readonly TestimonialItem[]): boolean {
  return flag(s, "feature.testimonials") && items.length > 0;
}

/** Numéro sur deux chiffres : 1 donne « 01 ». */
export function stepNumber(i: number): string {
  return String(i + 1).padStart(2, "0");
}
