import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { bookableFamilies, discoveryHref, findDiscoveryFormula, withDiscoveryTopic } from "@/lib/catalog/bookable";

/** Sans appel réservable en ligne, le bouton mène au contact, sujet déjà choisi. */
const CONTACT = "/contact?sujet=Appel%20d%C3%A9couverte#ecrire";
import type { FamilyView, FormulaView } from "@/lib/catalog/types";

function formula(id: string, label: string, bookingMode: FormulaView["bookingMode"], durationMin: number | null): FormulaView {
  return {
    id,
    label,
    detail: "",
    launchPriceCents: null,
    fullPriceCents: null,
    installments: 1,
    unit: "",
    priceText: "Offert",
    bookingMode,
    durationMin,
    sortOrder: 0,
    visible: true,
  };
}

function family(id: string, formulas: FormulaView[]): FamilyView {
  return {
    id,
    slug: id,
    kind: "FAMILY",
    name: id,
    tagline: "",
    accent: "dark",
    imageId: null,
    entryFormula: null,
    sortOrder: 0,
    visible: true,
    offers: [
      {
        id: `${id}-o`,
        slug: `${id}-o`,
        name: "Offre",
        format: "",
        includes: [],
        description: null,
        audience: "",
        tag: "",
        places: [],
        imageId: null,
        featuredFormula: null,
        formulas,
        sortOrder: 0,
        visible: true,
      },
    ],
  };
}

describe("formules du parcours", () => {
  it("bookableFamilies retire les formules NONE, les SLOT sans durée et les familles devenues vides", () => {
    const result = bookableFamilies([
      family("a", [formula("a1", "Séance", "SLOT", 60), formula("a2", "Bon cadeau", "NONE", null)]),
      family("b", [formula("b1", "Sur devis", "NONE", null)]),
      family("c", [formula("c1", "Pack", "REQUEST", null), formula("c2", "Sans durée", "SLOT", null)]),
    ]);
    assert.deepEqual(
      result.map((f) => [f.id, f.offers[0].formulas.map((x) => x.id)]),
      [["a", ["a1"]], ["c", ["c1"]]],
    );
  });
});

describe("appel découverte", () => {
  it("trouve la formule SLOT par son libellé, dans toute famille", () => {
    const families = [
      family("sport", [formula("s1", "Séance découverte", "SLOT", 60)]),
      family("carte", [formula("x", "Mesures", "REQUEST", null), formula("y", "Appel découverte", "SLOT", 20)]),
    ];
    assert.equal(findDiscoveryFormula(families)?.id, "y");
    assert.equal(discoveryHref(families), "/reservation?formule=y");
  });

  it("ignore la casse et les accents du libellé", () => {
    const families = [family("carte", [formula("y", "  APPEL DECOUVERTE gratuit", "SLOT", 20)])];
    assert.equal(findDiscoveryFormula(families)?.id, "y");
  });

  it("écarte une formule REQUEST et une formule SLOT sans durée", () => {
    const families = [
      family("carte", [formula("r", "Appel découverte", "REQUEST", null), formula("z", "Appel découverte", "SLOT", null)]),
    ];
    assert.equal(findDiscoveryFormula(families), null);
    assert.equal(discoveryHref(families), CONTACT);
  });

  it("sans formule d'appel, mène au formulaire de contact", () => {
    assert.equal(discoveryHref([family("z", [formula("z1", "Séance", "SLOT", 60)])]), CONTACT);
    assert.equal(discoveryHref([]), CONTACT);
  });

  it("le sujet « Appel découverte » ouvre la liste du contact, sans doublon", () => {
    assert.deepEqual(withDiscoveryTopic(["Nutrition", "Autre"]), ["Appel découverte", "Nutrition", "Autre"]);
    assert.deepEqual(withDiscoveryTopic(["Autre", "appel decouverte"]), ["Autre", "appel decouverte"]);
    assert.deepEqual(withDiscoveryTopic([]), ["Appel découverte"]);
  });
});
