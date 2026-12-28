import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import {
  getCatalog,
  getFamilyBySlug,
  getFormulaForBooking,
  getPricingContext,
} from "@/lib/catalog/queries";
import { prisma, resetDb } from "../helpers/db";
import { currentPrice, entryPriceLabel } from "@/lib/catalog/pricing";
import { makeCatalog, runSeedScript, SEED_ADMIN } from "../helpers/seed";

/** Vrai si un objet de l'arbre porte la propriété `adminNote`. */
function hasAdminNote(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasAdminNote);
  if (value && typeof value === "object") {
    if (Object.hasOwn(value, "adminNote")) return true;
    return Object.values(value).some(hasAdminNote);
  }
  return false;
}

/** Catalogue de base plus une formule masquée avec une note interne. */
async function setup() {
  const base = await makeCatalog();
  const hidden = await prisma.formula.create({
    data: {
      offerId: base.offer.id,
      label: "Séance à l'unité",
      launchPriceCents: 13000,
      fullPriceCents: 13000,
      sortOrder: 2,
      visible: false,
      adminNote: "Tarif à confirmer.",
    },
  });
  await prisma.offer.update({
    where: { id: base.offer.id },
    data: { featuredFormulaId: base.request.id },
  });
  await prisma.offerFamily.update({
    where: { id: base.family.id },
    data: { entryFormulaId: base.slot.id },
  });
  return { ...base, hidden };
}

describe("lecture du catalogue", () => {
  beforeEach(resetDb);

  it("la portée publique retire la formule masquée et n'a aucun adminNote", async () => {
    const { hidden } = await setup();
    const catalog = await getCatalog();
    const offer = catalog.families[0].offers[0];
    assert.deepEqual(
      offer.formulas.map((f) => f.label),
      ["Séance découverte", "Pack de 10 séances"],
    );
    assert.ok(!offer.formulas.some((f) => f.id === hidden.id));
    assert.equal(hasAdminNote(catalog), false);
    assert.equal(hasAdminNote(await getFamilyBySlug("sport")), false);
    assert.equal(hasAdminNote(await getFormulaForBooking(hidden.id)), false);
  });

  it("la portée admin garde la formule masquée et sa note", async () => {
    const { hidden } = await setup();
    const catalog = await getCatalog("admin");
    const formulas = catalog.families[0].offers[0].formulas;
    assert.equal(formulas.length, 3);
    const found = formulas.find((f) => f.id === hidden.id);
    assert.equal(found?.adminNote, "Tarif à confirmer.");
    assert.equal(found?.visible, false);
    assert.equal(formulas[0].adminNote, "");
  });

  it("résout la formule mise en avant et la formule d'entrée", async () => {
    const { slot, request } = await setup();
    const family = (await getCatalog()).families[0];
    assert.equal(family.offers[0].featuredFormula?.id, request.id);
    assert.equal(family.entryFormula?.id, slot.id);
  });

  it("masquer la formule mise en avant retombe sur la première formule visible", async () => {
    const { slot, request } = await setup();
    await prisma.formula.update({ where: { id: request.id }, data: { visible: false } });
    const offer = (await getCatalog()).families[0].offers[0];
    assert.equal(offer.featuredFormula?.id, slot.id);
  });

  it("masquer la formule d'entrée donne entryFormula = null", async () => {
    const { slot } = await setup();
    await prisma.formula.update({ where: { id: slot.id }, data: { visible: false } });
    assert.equal((await getCatalog()).families[0].entryFormula, null);
    assert.equal((await getCatalog("admin")).families[0].entryFormula?.id, slot.id);
  });

  it("une référence orpheline se lit comme absente", async () => {
    const { offer, family, slot } = await setup();
    await prisma.offer.update({ where: { id: offer.id }, data: { featuredFormulaId: "inconnu" } });
    await prisma.offerFamily.update({ where: { id: family.id }, data: { entryFormulaId: null } });
    const view = (await getCatalog()).families[0];
    assert.equal(view.offers[0].featuredFormula?.id, slot.id);
    assert.equal(view.entryFormula, null);
  });

  it("masquer toutes les formules d'une offre la retire, puis la famille vide disparaît", async () => {
    const { family, offer } = await setup();
    const second = await prisma.offer.create({
      data: { familyId: family.id, slug: "suivi-en-ligne", name: "Suivi en ligne", format: "", includes: "", sortOrder: 1 },
    });
    await prisma.formula.create({ data: { offerId: second.id, label: "Mensuel", fullPriceCents: 22000 } });
    await prisma.formula.updateMany({ where: { offerId: offer.id }, data: { visible: false } });
    let view = await getCatalog();
    assert.deepEqual(view.families[0].offers.map((o) => o.slug), ["suivi-en-ligne"]);

    await prisma.formula.updateMany({ where: { offerId: second.id }, data: { visible: false } });
    view = await getCatalog();
    assert.deepEqual(view.families, []);
    assert.equal(await getFamilyBySlug("sport"), null);
    assert.equal((await getCatalog("admin")).families[0].offers.length, 2);
  });

  it("une offre ou une famille masquée est absente de la vue publique", async () => {
    const { family, offer } = await setup();
    await prisma.offer.update({ where: { id: offer.id }, data: { visible: false } });
    assert.deepEqual((await getCatalog()).families, []);
    await prisma.offer.update({ where: { id: offer.id }, data: { visible: true } });
    await prisma.offerFamily.update({ where: { id: family.id }, data: { visible: false } });
    assert.deepEqual((await getCatalog()).families, []);
    assert.equal(await getFamilyBySlug("sport"), null);
    assert.equal((await getFamilyBySlug("sport", "admin"))?.visible, false);
  });

  it("trie par sortOrder puis par date de création", async () => {
    const { offer } = await setup();
    const late = await prisma.formula.create({
      data: { offerId: offer.id, label: "Z en tête", sortOrder: -1, createdAt: new Date("2030-01-01") },
    });
    const early = await prisma.formula.create({
      data: { offerId: offer.id, label: "A en tête", sortOrder: -1, createdAt: new Date("2020-01-01") },
    });
    const labels = (await getCatalog()).families[0].offers[0].formulas.map((f) => f.id);
    assert.deepEqual(labels.slice(0, 2), [early.id, late.id]);
  });

  it("découpe includes et places, ignore une description invalide", async () => {
    const { offer } = await setup();
    await prisma.offer.update({
      where: { id: offer.id },
      data: {
        includes: "  Bilan complet \n\n Programme écrit\n   \n",
        places: "ONLINE,DOMICILE, GYM",
        description: "{pas du json",
      },
    });
    let view = (await getCatalog()).families[0].offers[0];
    assert.deepEqual(view.includes, ["Bilan complet", "Programme écrit"]);
    assert.deepEqual(view.places, ["GYM", "ONLINE"]);
    assert.equal(view.description, null);

    const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Pour toi." }] }] };
    await prisma.offer.update({ where: { id: offer.id }, data: { description: JSON.stringify(doc) } });
    view = (await getCatalog()).families[0].offers[0];
    assert.deepEqual(view.description, doc);
  });

  it("getFamilyBySlug renvoie null pour un slug inconnu", async () => {
    await setup();
    assert.equal(await getFamilyBySlug("inconnu"), null);
    assert.equal((await getFamilyBySlug("sport"))?.offers.length, 1);
  });

  it("getFormulaForBooking renvoie la formule avec son offre et sa famille", async () => {
    const { slot, offer, family } = await setup();
    const found = await getFormulaForBooking(slot.id);
    assert.equal(found?.formula.id, slot.id);
    assert.equal(found?.formula.bookingMode, "SLOT");
    assert.deepEqual(found?.offer, { id: offer.id, slug: offer.slug, name: offer.name, places: ["GYM"] });
    assert.deepEqual(found?.family, { id: family.id, slug: "sport", name: "Sport", kind: "FAMILY" });
  });

  it("getFormulaForBooking renvoie null pour une formule masquée, une offre masquée ou un identifiant inconnu", async () => {
    const { hidden, slot, offer, family } = await setup();
    assert.equal(await getFormulaForBooking(hidden.id), null);
    assert.equal(await getFormulaForBooking("inconnu"), null);
    await prisma.offer.update({ where: { id: offer.id }, data: { visible: false } });
    assert.equal(await getFormulaForBooking(slot.id), null);
    await prisma.offer.update({ where: { id: offer.id }, data: { visible: true } });
    await prisma.offerFamily.update({ where: { id: family.id }, data: { visible: false } });
    assert.equal(await getFormulaForBooking(slot.id), null);
  });

  it("getPricingContext lit le jour de Zurich et pricing.launchUntil", async () => {
    assert.deepEqual(await getPricingContext(new Date("2027-04-30T22:30:00Z")), {
      today: "2027-05-01",
      launchUntil: "2027-04-30",
    });
    const catalog = await getCatalog();
    assert.equal(catalog.pricing.launchUntil, "2027-04-30");
  });
});

describe("lecture du catalogue chargé par le script", () => {
  beforeEach(async () => {
    await resetDb();
    const run = runSeedScript(SEED_ADMIN);
    assert.equal(run.code, 0, run.stderr);
  });

  it("la portée publique n'a ni salle-unite ni salle-pack-5, la portée admin les a", async () => {
    const labels = (c: Awaited<ReturnType<typeof getCatalog>>) =>
      c.families.flatMap((f) => f.offers).flatMap((o) => o.formulas.map((x) => x.label));
    const pub = await getCatalog();
    const salle = pub.families[0].offers[0];
    assert.equal(salle.slug, "coaching-en-salle");
    assert.deepEqual(salle.formulas.map((f) => f.label), ["Séance découverte", "Pack de 10 séances"]);
    assert.equal(labels(pub).length, 31);
    assert.equal(hasAdminNote(pub), false);

    const admin = await getCatalog("admin");
    assert.equal(labels(admin).length, 33);
    const adminSalle = admin.families[0].offers[0].formulas.map((f) => f.label);
    assert.deepEqual(adminSalle, ["Séance découverte", "Séance à l'unité", "Pack de 5 séances", "Pack de 10 séances"]);
  });

  it("prix d'appel de départ, puis après le 30 avril 2027", async () => {
    const { families } = await getCatalog();
    const during = { today: "2027-04-30", launchUntil: "2027-04-30" };
    const after = { today: "2027-05-01", launchUntil: "2027-04-30" };
    const nb = (s: string | null) => s?.replace(/[\u00A0\u202F]/g, " ") ?? null;
    assert.deepEqual(families.map((f) => nb(entryPriceLabel(f, during))), [
      "dès 28 CHF la séance",
      "dès 120 CHF",
      "dès 680 CHF",
      null,
    ]);
    assert.deepEqual(families.map((f) => nb(entryPriceLabel(f, after))), [
      "dès 30 CHF la séance",
      "dès 150 CHF",
      "dès 720 CHF",
      null,
    ]);
    const transformation = families[2].offers[1];
    assert.equal(transformation.tag, "Offre phare");
    assert.equal(nb(currentPrice(transformation.featuredFormula!, during).text), "1 390 CHF");
  });
});
