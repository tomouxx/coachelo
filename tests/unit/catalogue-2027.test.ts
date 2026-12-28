import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { CATALOGUE_2027, catalogSeedSchema, type CatalogSeed } from "../../prisma/catalogue-2027";

const offers = CATALOGUE_2027.flatMap((f) => f.offers);
const formulas = offers.flatMap((o) => o.formulas);

/** Toutes les chaînes du fichier, à toute profondeur. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

const clone = (): CatalogSeed => structuredClone(CATALOGUE_2027);

describe("catalogue 2027", () => {
  it("catalogSeedSchema accepte CATALOGUE_2027", () => {
    const result = catalogSeedSchema.safeParse(CATALOGUE_2027);
    assert.ok(result.success, result.success ? "" : JSON.stringify(result.error.issues));
  });

  it("4 familles, 10 offres, 33 formules", () => {
    assert.equal(CATALOGUE_2027.length, 4);
    assert.equal(offers.length, 10);
    assert.equal(formulas.length, 33);
  });

  it("exactement 4 formules SLOT, de 45, 60, 75 et 20 minutes, et 1 NONE", () => {
    const slots = formulas.filter((f) => f.bookingMode === "SLOT");
    assert.deepEqual(
      slots.map((f) => [f.key, f.durationMin]),
      [
        ["salle-decouverte", 45],
        ["circuit-essai", 60],
        ["bilan-75", 75],
        ["carte-appel", 20],
      ],
    );
    assert.deepEqual(formulas.filter((f) => f.bookingMode === "NONE").map((f) => f.key), ["carte-bon-cadeau"]);
  });

  it("exactement 2 formules masquées, toutes deux avec une adminNote", () => {
    const hidden = formulas.filter((f) => f.visible === false);
    assert.deepEqual(hidden.map((f) => f.key), ["salle-unite", "salle-pack-5"]);
    assert.ok(hidden.every((f) => (f.adminNote ?? "").length > 0));
    assert.ok(formulas.filter((f) => f.visible !== false).every((f) => !f.adminNote));
  });

  it("aucune chaîne ne contient « domicile »", () => {
    assert.ok(!strings(CATALOGUE_2027).some((s) => /domicile/i.test(s)));
  });

  it("aucun code interne de la grille dans un nom, un libellé ou un slug", () => {
    const names = [
      ...CATALOGUE_2027.flatMap((f) => [f.name, f.slug]),
      ...offers.flatMap((o) => [o.name, o.slug]),
      ...formulas.map((f) => f.label),
    ];
    assert.ok(names.every((s) => !/\b[SNH][1-3]\b/.test(s)));
  });

  it("formules d'entrée et prix d'appel de départ", () => {
    assert.deepEqual(CATALOGUE_2027.map((f) => f.entry), ["circuit-unite", "bilan-75", "equilibre-complet", null]);
    assert.deepEqual(CATALOGUE_2027.map((f) => f.kind), ["FAMILY", "FAMILY", "FAMILY", "CARTE"]);
  });

  it("une clé featured inconnue fait échouer le schéma", () => {
    const bad = clone();
    bad[0].offers[0].featured = "inconnue";
    const result = catalogSeedSchema.safeParse(bad);
    assert.equal(result.success, false);
    assert.deepEqual(result.error?.issues[0].path, [0, "offers", 0, "featured"]);
  });

  it("une clé entry hors de la famille fait échouer le schéma", () => {
    const bad = clone();
    bad[0].entry = "bilan-75";
    assert.equal(catalogSeedSchema.safeParse(bad).success, false);
  });

  it("une clé en double, une formule SLOT sans durée ou un libellé de 192 caractères échouent", () => {
    const dup = clone();
    dup[1].offers[0].formulas[1].key = "bilan-75";
    assert.equal(catalogSeedSchema.safeParse(dup).success, false);

    const noDuration = clone();
    delete noDuration[1].offers[0].formulas[0].durationMin;
    assert.equal(catalogSeedSchema.safeParse(noDuration).success, false);

    const long = clone();
    long[2].offers[0].formulas[0].label = "x".repeat(192);
    assert.equal(catalogSeedSchema.safeParse(long).success, false);
    long[2].offers[0].formulas[0].label = "x".repeat(191);
    assert.equal(catalogSeedSchema.safeParse(long).success, true);
  });
});
