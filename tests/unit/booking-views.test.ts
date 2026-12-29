import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { displaySlots, groupSlots, isFreePrice, offerChoices, othersLabel } from "@/components/booking/views";
import type { FormulaView } from "@/lib/catalog/types";

// Ce que le parcours montre d'abord (specs/04 §5) : créneaux à la demi-heure
// rangés par moment de la journée, une formule par offre.

const slot = (h: number, m = 0) => ({ startMin: h * 60 + m, label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` });
const labels = (slots: { label: string }[]) => slots.map((s) => s.label);

function formula(id: string): FormulaView {
  return {
    id, label: id, detail: "", launchPriceCents: 1000, fullPriceCents: 1000, installments: 1, unit: "",
    priceText: "", bookingMode: "SLOT", durationMin: 60, sortOrder: 0, visible: true,
  };
}

describe("créneaux proposés", () => {
  it("ne garde que l'heure et la demi-heure", () => {
    const shown = displaySlots([slot(9), slot(9, 15), slot(9, 30), slot(9, 45), slot(10)]);
    assert.deepEqual(labels(shown), ["09:00", "09:30", "10:00"]);
  });

  it("montre tout quand aucun créneau ne tombe sur la demi-heure", () => {
    assert.deepEqual(labels(displaySlots([slot(9, 15), slot(9, 45)])), ["09:15", "09:45"]);
    assert.deepEqual(displaySlots([]), []);
  });

  it("range en matin, après-midi et soir, sans groupe vide", () => {
    const groups = groupSlots([slot(8), slot(11, 30), slot(12), slot(17, 30), slot(18), slot(19, 30)]);
    assert.deepEqual(groups.map((g) => [g.title, labels(g.slots)]), [
      ["Matin", ["08:00", "11:30"]],
      ["Après-midi", ["12:00", "17:30"]],
      ["Soir", ["18:00", "19:30"]],
    ]);
    assert.deepEqual(groupSlots([slot(14)]).map((g) => g.title), ["Après-midi"]);
    assert.deepEqual(groupSlots([]), []);
  });
});

describe("formules d'une offre à l'étape 1", () => {
  const [a, b, c] = [formula("a"), formula("b"), formula("c")];
  const none = () => false;
  const ids = (list: FormulaView[] | undefined) => list?.map((f) => f.id);

  it("montre d'abord la formule mise en avant, replie les autres dans leur ordre", () => {
    const choices = offerChoices({ formulas: [a, b, c], featuredFormula: b }, none);
    assert.deepEqual(ids(choices?.shown), ["b"]);
    assert.deepEqual(ids(choices?.others), ["a", "c"]);
  });

  it("une formule offerte passe devant la formule mise en avant, sans doublon", () => {
    const free = (f: FormulaView) => f.id === "c";
    assert.deepEqual(ids(offerChoices({ formulas: [a, b, c], featuredFormula: a }, free)?.shown), ["c", "a"]);
    assert.deepEqual(ids(offerChoices({ formulas: [a, b, c], featuredFormula: c }, free)?.shown), ["c"]);
    assert.deepEqual(ids(offerChoices({ formulas: [a, b, c], featuredFormula: null }, free)?.others), ["a", "b"]);
  });

  it("sans formule mise en avant réservable ni offerte, montre la première", () => {
    assert.deepEqual(ids(offerChoices({ formulas: [a, b], featuredFormula: null }, none)?.shown), ["a"]);
    // La formule mise en avant n'est pas réservable en ligne : elle est absente de la liste.
    assert.deepEqual(ids(offerChoices({ formulas: [a, b], featuredFormula: c }, none)?.shown), ["a"]);
    assert.deepEqual(offerChoices({ formulas: [a], featuredFormula: a }, none)?.others, []);
    assert.equal(offerChoices({ formulas: [], featuredFormula: null }, none), null);
  });

  it("reconnaît une formule offerte par son montant nul ou par son prix en toutes lettres", () => {
    assert.equal(isFreePrice({ amountCents: 0, text: "Offert" }), true);
    assert.equal(isFreePrice({ amountCents: null, text: " Offerte " }), true);
    assert.equal(isFreePrice({ amountCents: null, text: "Sur demande" }), false);
    assert.equal(isFreePrice({ amountCents: 2800, text: "28 CHF" }), false);
  });

  it("accorde le libellé du repli", () => {
    assert.equal(othersLabel(1), "Voir l'autre formule");
    assert.equal(othersLabel(3), "Voir les 3 autres formules");
  });
});
