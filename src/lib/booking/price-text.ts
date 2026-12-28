// Texte de prix d'une réservation sans montant (specs/04 §6) : `Booking` ne
// garde que `priceCents`, le texte (« Offerte », « Sur demande ») se relit sur
// la formule. Une formule supprimée donne « Sur demande ».
import type { Booking } from "@prisma/client";
import { prisma } from "@/lib/db";

export const PRICE_ON_REQUEST = "Sur demande";

type PricedRow = Pick<Booking, "priceCents" | "formulaId">;

/** Texte de prix de chaque formule citée par une réservation sans montant. */
export async function formulaPriceTexts(rows: PricedRow[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.flatMap((r) => (r.priceCents === null && r.formulaId ? [r.formulaId] : [])))];
  if (ids.length === 0) return new Map();
  const formulas = await prisma.formula.findMany({ where: { id: { in: ids } }, select: { id: true, priceText: true } });
  return new Map(formulas.map((f) => [f.id, f.priceText.trim()]));
}

/** Texte à afficher quand `priceCents` est nul, chaîne vide sinon. */
export function priceTextOf(row: PricedRow, texts: Map<string, string>): string {
  if (row.priceCents !== null) return "";
  return (row.formulaId && texts.get(row.formulaId)) || PRICE_ON_REQUEST;
}

export async function bookingPriceText(row: PricedRow): Promise<string> {
  return priceTextOf(row, await formulaPriceTexts([row]));
}
