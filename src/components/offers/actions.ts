import type { BookingMode, FormulaView, Place } from "@/lib/catalog/types";
import type { Settings } from "@/lib/settings/types";

// Liens d'action d'une formule et libellés des lieux (specs/03 §3, specs/06 §6).

export interface FormulaAction {
  href: string;
  label: string;
}

/**
 * `choose` : règle RA-04 de specs/03 §3 (« Choisir », « Me contacter »).
 * `book` : tableau du détail d'une famille, specs/06 §6.2 (« Réserver »,
 * « Demander », aucun bouton pour NONE).
 */
export type ActionStyle = "choose" | "book";

export function formulaHref(f: Pick<FormulaView, "id" | "label" | "bookingMode">): string {
  if (f.bookingMode === "NONE") return `/contact?sujet=${encodeURIComponent(f.label)}`;
  return `/reservation?formule=${encodeURIComponent(f.id)}`;
}

const BOOK_LABELS: Record<BookingMode, string | null> = { SLOT: "Réserver", REQUEST: "Demander", NONE: null };

export function formulaAction(
  f: Pick<FormulaView, "id" | "label" | "bookingMode">,
  style: ActionStyle,
): FormulaAction | null {
  if (style === "book") {
    const label = BOOK_LABELS[f.bookingMode];
    return label ? { href: formulaHref(f), label } : null;
  }
  return { href: formulaHref(f), label: f.bookingMode === "NONE" ? "Me contacter" : "Choisir" };
}

export type PlaceLabels = Record<Place, string>;

export function placeLabels(s: Settings): PlaceLabels {
  return { GYM: s["places.gym"] ?? "", OUTDOOR: s["places.outdoor"] ?? "", ONLINE: s["places.online"] ?? "" };
}
