// Appels du parcours aux routes publiques (specs/04 §3). Le jour transmis est
// la chaîne de la case cliquée, sans aucune conversion.
import type { AvailabilityResponse, BookingInput, BookingResponse } from "@/lib/booking/schema";
import type { FamilyView, FormulaView, OfferView } from "@/lib/catalog/types";
import type { Day } from "@/lib/time/zurich";

export type Slot = AvailabilityResponse["slots"][number];

/** Erreur d'API lue dans le corps `{ error, code, fields }` (specs/07 §5). */
export interface ApiFailure {
  status: number; // 0 pour une panne réseau
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiFailure };

export function availabilityUrl(day: Day, formulaId: string): string {
  return `/api/availability?day=${encodeURIComponent(day)}&formule=${encodeURIComponent(formulaId)}`;
}

async function readFailure(res: Response): Promise<ApiFailure> {
  try {
    const body = (await res.json()) as { error?: unknown; code?: unknown; fields?: unknown };
    return {
      status: res.status,
      code: typeof body.code === "string" ? body.code : "",
      message: typeof body.error === "string" ? body.error : "",
      fields: body.fields && typeof body.fields === "object" ? (body.fields as Record<string, string>) : undefined,
    };
  } catch {
    return { status: res.status, code: "", message: "" };
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<Result<T>> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    return { ok: false, error: { status: 0, code: "", message: "" } };
  }
  if (!res.ok) return { ok: false, error: await readFailure(res) };
  try {
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, error: { status: res.status, code: "", message: "" } };
  }
}

export async function fetchSlots(day: Day, formulaId: string): Promise<Result<Slot[]>> {
  const result = await call<AvailabilityResponse>(availabilityUrl(day, formulaId));
  return result.ok ? { ok: true, data: result.data.slots } : result;
}

export function postBooking(input: BookingInput): Promise<Result<BookingResponse>> {
  return call<BookingResponse>("/api/bookings", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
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
