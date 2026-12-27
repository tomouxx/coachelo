import { centsToInput } from "@/components/admin/offers/form";
import type { AdminFormula } from "@/lib/catalog/admin-views";
import { parsePriceInput, type PriceInput } from "@/lib/catalog/pricing";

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

export const PRICE_ERROR = "Montant invalide. Exemple : 1 200 ou 22,50.";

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

function safePrice(text: string): number | null | undefined {
  try {
    return parsePriceInput(text);
  } catch {
    return undefined;
  }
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
