// Messages et réactions du parcours de réservation (specs/04 §5), sans état :
// BookingFlow les applique, tests/unit/booking-flow.test.ts les vérifie.
import type { FormulaView } from "@/lib/catalog/types";
import type { ApiFailure } from "@/lib/http/client";
import type { Choice } from "./requests";
import type { Step } from "./Steps";

export const MSG = {
  formulaGone: "Cette formule n'est plus disponible. Choisis-en une autre.",
  noSlot: "Aucun créneau ce jour-là. Choisis une autre date.",
  slotTaken: "Ce créneau vient d'être pris. Choisis-en un autre.",
  slotGone: "Ce créneau n'est plus proposé. Choisis-en un autre.",
  rateLimited: "Trop de demandes depuis cette connexion. Réessaie dans une heure.",
  consent: "Coche cette case pour envoyer ta demande.",
};

export function networkMessage(contactEmail: string): string {
  return contactEmail ? `L'envoi n'a pas abouti. Réessaie, ou écris à ${contactEmail}.` : "L'envoi n'a pas abouti. Réessaie.";
}

export function slotCount(n: number): string {
  if (n === 0) return MSG.noSlot;
  return n === 1 ? "1 créneau disponible ce jour-là." : `${n} créneaux disponibles ce jour-là.`;
}

/** Étapes du parcours selon le mode de la formule choisie. */
export function bookingSteps(mode: FormulaView["bookingMode"] | null): Step[] {
  return mode === "REQUEST" ? ["formula", "details"] : ["formula", "day", "slot", "details"];
}

/** Première étape : Date pour un créneau présélectionné, Coordonnées pour une demande. */
export function initialStep(preselected: Choice | null): Step {
  if (!preselected) return "formula";
  return preselected.formula.bookingMode === "SLOT" ? "day" : "details";
}

/** Champs que l'étape Coordonnées sait afficher sous leur saisie. */
const SHOWN_FIELDS = new Set(["firstName", "lastName", "email", "phone", "goal", "message", "consent"]);

export type FailureEffect =
  | { kind: "slot"; alert: string } // retour à Créneau, créneaux rechargés
  | { kind: "formulaGone" } // retour à Formule
  | { kind: "fields"; fields: Record<string, string>; alert: string | null }
  | { kind: "alert"; alert: string };

/** Réaction à un échec d'envoi (tableau des messages de specs/04 §5). */
export function failureEffect(error: ApiFailure, network: string): FailureEffect {
  if (error.code === "SlotTaken") return { kind: "slot", alert: MSG.slotTaken };
  if (error.code === "SlotUnavailable") return { kind: "slot", alert: MSG.slotGone };
  if (error.code === "FormulaNotFound") return { kind: "formulaGone" };
  if (error.status === 429) return { kind: "alert", alert: MSG.rateLimited };
  const fallback = error.status >= 400 && error.status < 500 && error.message ? error.message : network;
  if (error.status === 400 && error.fields) {
    const entries = Object.entries(error.fields);
    const shown = entries.filter(([key]) => SHOWN_FIELDS.has(key));
    if (shown.length > 0) {
      return { kind: "fields", fields: Object.fromEntries(shown), alert: shown.length < entries.length ? fallback : null };
    }
  }
  return { kind: "alert", alert: fallback };
}
