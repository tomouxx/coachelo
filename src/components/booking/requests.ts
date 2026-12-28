// Appels du parcours aux routes publiques (specs/04 §3). Le jour transmis est
// la chaîne de la case cliquée, sans aucune conversion.
import type { AvailabilityResponse, BookingInput, BookingResponse } from "@/lib/booking/schema";
import type { FamilyView, FormulaView, OfferView } from "@/lib/catalog/types";
import { call, postJson, type Result } from "@/lib/http/client";
import type { Day } from "@/lib/time/zurich";

export type Slot = AvailabilityResponse["slots"][number];

export type { ApiFailure, Result } from "@/lib/http/client";

export function availabilityUrl(day: Day, formulaId: string): string {
  return `/api/availability?day=${encodeURIComponent(day)}&formule=${encodeURIComponent(formulaId)}`;
}

export async function fetchSlots(day: Day, formulaId: string): Promise<Result<Slot[]>> {
  const result = await call<AvailabilityResponse>(availabilityUrl(day, formulaId));
  return result.ok ? { ok: true, data: result.data.slots } : result;
}

export function postBooking(input: BookingInput): Promise<Result<BookingResponse>> {
  return postJson<BookingResponse>("/api/bookings", input);
}

/** Formule choisie et son offre, retrouvées dans les familles reçues. */
export interface Choice {
  formula: FormulaView;
  offer: OfferView;
}

export function findChoice(families: FamilyView[], formulaId: string | null): Choice | null {
  if (!formulaId) return null;
  for (const family of families) {
    for (const offer of family.offers) {
      const formula = offer.formulas.find((f) => f.id === formulaId);
      if (formula) return { formula, offer };
    }
  }
  return null;
}
