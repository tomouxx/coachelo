import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { draftsOf, previewFamilies } from "@/components/admin/prices/rows";
import type { AdminFamily, AdminFormula } from "@/lib/catalog/admin-views";

function formula(id: string, over: Partial<AdminFormula> = {}): AdminFormula {
  return {
    id,
    offerId: "o1",
    label: `Formule ${id}`,
    detail: "",
    launchPriceCents: 10000,
    fullPriceCents: 12000,
    installments: 1,
    unit: "",
    priceText: "",
    bookingMode: "REQUEST",
    durationMin: null,
    adminNote: "Note interne",
    sortOrder: 0,
    visible: true,
    updatedAt: "2026-12-28T00:00:00.000Z",
    ...over,
  };
}

function family(formulas: AdminFormula[], featuredFormulaId: string | null = null): AdminFamily {
  return {
    id: "fam",
    slug: "sport",
    kind: "FAMILY",
    name: "Sport",
    tagline: "",
    accent: "rose",
    imageId: null,
    entryFormulaId: null,
    sortOrder: 0,
    visible: true,
    offers: [
      {
        id: "o1",
        familyId: "fam",
        slug: "salle",
        name: "Coaching en salle",
        format: "",
        includes: [],
        description: "",
        audience: "",
        tag: "",
        places: ["GYM"],
        imageId: null,
        featuredFormulaId,
        sortOrder: 0,
        visible: true,
        formulas,
      },
    ],
  };
}

describe("aperçu des tarifs (specs/05 §4.5)", () => {
  it("prend les valeurs saisies et retire les formules masquées", () => {
    const fams = [family([formula("a"), formula("b"), formula("c", { visible: false })], "b")];
    const drafts = draftsOf(fams[0].offers[0].formulas);
    drafts.b = { ...drafts.b, label: "Renommée", launchPrice: "90", fullPrice: "110" };
    drafts.a = { ...drafts.a, visible: false };

    const [fam] = previewFamilies(fams, drafts);
    const offer = fam.offers[0];
    assert.deepEqual(offer.formulas.map((f) => f.id), ["b"]);
    assert.equal(offer.featuredFormula?.label, "Renommée");
    assert.equal(offer.featuredFormula?.launchPriceCents, 9000);
    assert.equal(offer.featuredFormula?.adminNote, undefined);
  });

  it("formule mise en avant masquée : la première visible ; offre sans formule visible retirée", () => {
    const fams = [family([formula("a"), formula("b")], "a")];
    const drafts = draftsOf(fams[0].offers[0].formulas);
    drafts.a = { ...drafts.a, visible: false };
    assert.equal(previewFamilies(fams, drafts)[0].offers[0].featuredFormula?.id, "b");
    drafts.b = { ...drafts.b, visible: false };
    assert.deepEqual(previewFamilies(fams, drafts), []);
  });
});
