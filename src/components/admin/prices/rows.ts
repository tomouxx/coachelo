import { centsToInput } from "@/components/admin/offers/form";
import { PRICE_ERROR, parsePriceField } from "@/components/admin/ui/price-field";
import type { AdminFamily, AdminFormula } from "@/lib/catalog/admin-views";
import type { PriceInput } from "@/lib/catalog/pricing";
import type { FormulaView, OfferView } from "@/lib/catalog/types";

// Lignes du tableau des tarifs : saisie en cours, comparaison avec la version
// enregistrée, conversion vers le corps de PUT /api/admin/prices (specs/05 §4).

export interface RowDraft {
  label: string;
  launchPrice: string;
  fullPrice: string;
  installments: string;
  unit: string;
  priceText: string;
  visible: boolean;
  adminNote: string;
}

export type Drafts = Record<string, RowDraft>;

export function draftOf(f: AdminFormula): RowDraft {
  return {
    label: f.label,
    launchPrice: centsToInput(f.launchPriceCents),
    fullPrice: centsToInput(f.fullPriceCents),
    installments: String(f.installments),
    unit: f.unit,
    priceText: f.priceText,
    visible: f.visible,
    adminNote: f.adminNote,
  };
}

export function draftsOf(formulas: AdminFormula[]): Drafts {
  return Object.fromEntries(formulas.map((f) => [f.id, draftOf(f)]));
}

export function rowChanged(a: RowDraft, b: RowDraft): boolean {
  return (Object.keys(a) as (keyof RowDraft)[]).some((k) => a[k] !== b[k]);
}

/** Centimes, `null` pour un champ vide, `undefined` pour une saisie invalide. */
function safePrice(text: string): number | null | undefined {
  const parsed = parsePriceField(text);
  return "cents" in parsed ? parsed.cents : undefined;
}

/** Valeurs de prix d'une ligne en cours de saisie, pour l'aperçu. Une saisie invalide compte comme vide. */
export function previewInput(d: RowDraft): PriceInput & { visible: boolean } {
  const installments = Number(d.installments);
  return {
    launchPriceCents: safePrice(d.launchPrice) ?? null,
    fullPriceCents: safePrice(d.fullPrice) ?? null,
    installments: Number.isInteger(installments) && installments >= 1 ? installments : 1,
    unit: d.unit,
    priceText: d.priceText,
    visible: d.visible,
  };
}

/** Ligne du corps de la requête, ou les erreurs de la ligne sous la forme `rows.<id>.<champ>`. */
export function toPriceRow(id: string, updatedAt: string, d: RowDraft) {
  const errors: Record<string, string> = {};
  const launchPriceCents = safePrice(d.launchPrice);
  const fullPriceCents = safePrice(d.fullPrice);
  if (launchPriceCents === undefined) errors[`rows.${id}.launchPriceCents`] = PRICE_ERROR;
  if (fullPriceCents === undefined) errors[`rows.${id}.fullPriceCents`] = PRICE_ERROR;
  const installments = Number(d.installments);
  if (!Number.isInteger(installments) || installments < 1 || installments > 12) {
    errors[`rows.${id}.installments`] = "Entre 1 et 12.";
  }
  if (d.label.trim() === "") errors[`rows.${id}.label`] = "Indique un libellé.";
  const row = {
    id,
    updatedAt,
    label: d.label,
    launchPriceCents: launchPriceCents ?? null,
    fullPriceCents: fullPriceCents ?? null,
    installments,
    unit: d.unit,
    priceText: d.priceText,
    visible: d.visible,
    adminNote: d.adminNote,
  };
  return { row, errors };
}

/** Identifiant d'une cellule, cible du focus quand elle est en erreur. */
export function cellId(rowId: string, field: string): string {
  return `price-${rowId}-${field}`;
}

export interface PreviewFamily {
  id: string;
  name: string;
  offers: OfferView[];
}

/**
 * Familles et offres telles que le site les montrerait avec la saisie en
 * cours (specs/05 §4.5) : éléments masqués retirés, libellés et prix des
 * brouillons, formule mise en avant ou, à défaut, la première visible.
 */
export function previewFamilies(families: AdminFamily[], drafts: Drafts): PreviewFamily[] {
  return families
    .filter((fam) => fam.visible)
    .map((fam) => ({
      id: fam.id,
      name: fam.name,
      offers: fam.offers
        .filter((o) => o.visible)
        .map((o): OfferView => {
          const formulas = o.formulas.flatMap((f): FormulaView[] => {
            const d = drafts[f.id] ?? draftOf(f);
            const { visible, ...price } = previewInput(d);
            if (!visible) return [];
            const { id, detail, bookingMode, durationMin, sortOrder } = f;
            return [{ id, label: d.label, detail, ...price, bookingMode, durationMin, sortOrder, visible }];
          });
          return {
            id: o.id,
            slug: o.slug,
            name: o.name,
            format: o.format,
            includes: o.includes,
            description: null,
            audience: o.audience,
            tag: o.tag,
            places: o.places,
            imageId: o.imageId,
            featuredFormula: formulas.find((f) => f.id === o.featuredFormulaId) ?? formulas[0] ?? null,
            formulas,
            sortOrder: o.sortOrder,
            visible: o.visible,
          };
        })
        .filter((o) => o.formulas.length > 0),
    }))
    .filter((fam) => fam.offers.length > 0);
}
