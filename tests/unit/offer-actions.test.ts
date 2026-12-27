import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { formulaAction, formulaHref, placeLabels } from "@/components/offers/actions";

const slot = { id: "f1", label: "Bilan nutritionnel", bookingMode: "SLOT" as const };
const request = { id: "f2", label: "Pack", bookingMode: "REQUEST" as const };
const none = { id: "f3", label: "Bon cadeau", bookingMode: "NONE" as const };

describe("actions des formules", () => {
  it("SLOT et REQUEST mènent à la réservation, NONE au contact (RA-04)", () => {
    assert.equal(formulaHref(slot), "/reservation?formule=f1");
    assert.equal(formulaHref(request), "/reservation?formule=f2");
    assert.equal(formulaHref(none), "/contact?sujet=Bon%20cadeau");
  });

  it("libellés de RA-04", () => {
    assert.deepEqual(formulaAction(slot, "choose"), { href: "/reservation?formule=f1", label: "Choisir" });
    assert.deepEqual(formulaAction(none, "choose"), { href: "/contact?sujet=Bon%20cadeau", label: "Me contacter" });
  });

  it("libellés du détail d'une famille, sans bouton pour NONE (specs/06 §6.2)", () => {
    assert.equal(formulaAction(slot, "book")?.label, "Réserver");
    assert.equal(formulaAction(request, "book")?.label, "Demander");
    assert.equal(formulaAction(none, "book"), null);
  });

  it("libellés des lieux lus dans les réglages", () => {
    assert.deepEqual(placeLabels({ "places.gym": "En salle", "places.outdoor": "Dehors", "places.online": "En ligne" }), {
      GYM: "En salle",
      OUTDOOR: "Dehors",
      ONLINE: "En ligne",
    });
  });
});
