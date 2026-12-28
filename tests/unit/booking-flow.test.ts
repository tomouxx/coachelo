import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { bookingSteps, failureEffect, initialStep, MSG, networkMessage, slotCount } from "@/components/booking/messages";
import type { ApiFailure, Choice } from "@/components/booking/requests";
import type { FormulaView, OfferView } from "@/lib/catalog/types";

// Tableau des messages et enchaînement des étapes du parcours (specs/04 §5).

const NETWORK = networkMessage("elodie@example.ch");

function failure(status: number, code = "", message = "", fields?: Record<string, string>): ApiFailure {
  return { status, code, message, fields };
}

function choice(bookingMode: FormulaView["bookingMode"]): Choice {
  const formula = { id: "f", label: "Séance", bookingMode, durationMin: bookingMode === "SLOT" ? 60 : null } as FormulaView;
  return { formula, offer: { id: "o", name: "Offre" } as OfferView };
}

describe("réaction à un échec d'envoi", () => {
  it("SlotTaken et SlotUnavailable ramènent à l'étape Créneau", () => {
    assert.deepEqual(failureEffect(failure(409, "SlotTaken", "x"), NETWORK), { kind: "slot", alert: MSG.slotTaken });
    assert.deepEqual(failureEffect(failure(409, "SlotUnavailable", "x"), NETWORK), { kind: "slot", alert: MSG.slotGone });
  });

  it("FormulaNotFound ramène à l'étape Formule", () => {
    assert.deepEqual(failureEffect(failure(404, "FormulaNotFound", "x"), NETWORK), { kind: "formulaGone" });
  });

  it("429 affiche le message de limite", () => {
    assert.deepEqual(failureEffect(failure(429, "RateLimited", "x"), NETWORK), { kind: "alert", alert: MSG.rateLimited });
  });

  it("une panne réseau ou une erreur 500 affiche le message réseau avec l'adresse", () => {
    assert.deepEqual(failureEffect(failure(0), NETWORK), { kind: "alert", alert: NETWORK });
    assert.deepEqual(failureEffect(failure(500, "InternalError", "Erreur interne"), NETWORK), { kind: "alert", alert: NETWORK });
    assert.equal(NETWORK, "L'envoi n'a pas abouti. Réessaie, ou écris à elodie@example.ch.");
    assert.equal(networkMessage(""), "L'envoi n'a pas abouti. Réessaie.");
  });

  it("InvalidInput : messages sous les champs affichés", () => {
    const effect = failureEffect(failure(400, "ValidationFailed", "Champs invalides", { email: "E-mail invalide" }), NETWORK);
    assert.deepEqual(effect, { kind: "fields", fields: { email: "E-mail invalide" }, alert: null });
  });

  it("InvalidInput sur un champ non affiché : le message général s'ajoute", () => {
    const mixed = failureEffect(failure(400, "ValidationFailed", "Champs invalides", { email: "E-mail invalide", startMin: "x" }), NETWORK);
    assert.deepEqual(mixed, { kind: "fields", fields: { email: "E-mail invalide" }, alert: "Champs invalides" });
    const hidden = failureEffect(failure(400, "ValidationFailed", "Champs invalides", { day: "x", formulaId: "y" }), NETWORK);
    assert.deepEqual(hidden, { kind: "alert", alert: "Champs invalides" });
    const silent = failureEffect(failure(400, "ValidationFailed", "", { kind: "x" }), NETWORK);
    assert.deepEqual(silent, { kind: "alert", alert: NETWORK });
  });

  it("une autre erreur 4xx affiche son message", () => {
    assert.deepEqual(failureEffect(failure(403, "ForbiddenOrigin", "Origine refusée"), NETWORK), { kind: "alert", alert: "Origine refusée" });
  });
});

describe("étapes du parcours", () => {
  it("quatre étapes pour un créneau, deux pour une demande", () => {
    assert.deepEqual(bookingSteps("SLOT"), ["formula", "day", "slot", "details"]);
    assert.deepEqual(bookingSteps(null), ["formula", "day", "slot", "details"]);
    assert.deepEqual(bookingSteps("REQUEST"), ["formula", "details"]);
  });

  it("présélection : Date pour un créneau, Coordonnées pour une demande, Formule sans elle", () => {
    assert.equal(initialStep(choice("SLOT")), "day");
    assert.equal(initialStep(choice("REQUEST")), "details");
    assert.equal(initialStep(null), "formula");
  });

  it("annonce du nombre de créneaux", () => {
    assert.equal(slotCount(0), MSG.noSlot);
    assert.equal(slotCount(1), "1 créneau disponible ce jour-là.");
    assert.equal(slotCount(3), "3 créneaux disponibles ce jour-là.");
  });
});
