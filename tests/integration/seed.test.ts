import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";
import { verifyPassword } from "@/lib/auth/password";
import { prisma, resetDb } from "../helpers/db";
import { makeAdmin, runSeedScript, SEED_ADMIN } from "../helpers/seed";

const LINES_CREATED = ["Comptes : créé", "Catalogue : créé", "Disponibilités : créé"];
const LINES_UNCHANGED = [
  "Comptes : déjà présent, inchangé",
  "Catalogue : déjà présent, inchangé",
  "Disponibilités : déjà présent, inchangé",
];

const lines = (out: string) => out.trim().split("\n");

/** Instantanés `updatedAt` de toutes les lignes qui en portent. */
async function stamps(): Promise<Record<string, number>> {
  const all = [
    ...(await prisma.user.findMany()).map((r) => [`user:${r.id}`, r.updatedAt] as const),
    ...(await prisma.offerFamily.findMany()).map((r) => [`family:${r.id}`, r.updatedAt] as const),
    ...(await prisma.offer.findMany()).map((r) => [`offer:${r.id}`, r.updatedAt] as const),
    ...(await prisma.formula.findMany()).map((r) => [`formula:${r.id}`, r.updatedAt] as const),
  ];
  return Object.fromEntries(all.map(([k, d]) => [k, d.getTime()]));
}

describe("script d'initialisation", () => {
  beforeEach(resetDb);

  it("crée le compte, le catalogue et les disponibilités sur une base vide", async () => {
    const run = runSeedScript(SEED_ADMIN);
    assert.equal(run.code, 0, run.stderr);
    assert.deepEqual(lines(run.stdout), LINES_CREATED);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "elodie@exemple.ch" } });
    assert.equal(user.name, "Élodie");
    assert.ok(await verifyPassword("motdepasse-long", user.passwordHash));

    assert.equal(await prisma.offerFamily.count(), 4);
    assert.equal(await prisma.offer.count(), 10);
    assert.equal(await prisma.formula.count(), 33);
    assert.equal(await prisma.priceHistory.count(), 0);
    assert.equal(await prisma.setting.count(), 0);
    assert.equal(await prisma.testimonial.count(), 0);

    const rules = await prisma.availabilityRule.findMany({ orderBy: { weekday: "asc" } });
    assert.deepEqual(
      rules.map((r) => [r.weekday, r.startMin, r.endMin, r.active]),
      [
        [1, 480, 1140, true],
        [2, 480, 1140, true],
        [3, 480, 1140, true],
        [4, 480, 1140, true],
        [5, 480, 1140, true],
        [6, 540, 780, true],
      ],
    );
  });

  it("relie les formules mises en avant et d'entrée, convertit les montants", async () => {
    assert.equal(runSeedScript(SEED_ADMIN).code, 0);
    const families = await prisma.offerFamily.findMany({ orderBy: { sortOrder: "asc" } });
    assert.deepEqual(families.map((f) => f.slug), ["sport", "nutrition", "hybride", "a-la-carte"]);
    const sport = families[0];
    const entry = await prisma.formula.findUniqueOrThrow({ where: { id: sport.entryFormulaId ?? "" } });
    assert.equal(entry.label, "Séance à l'unité");
    assert.equal(entry.launchPriceCents, 2800);
    assert.equal(entry.fullPriceCents, 3000);
    assert.equal(entry.unit, "la séance");
    assert.equal(families[3].entryFormulaId, null);

    const salle = await prisma.offer.findUniqueOrThrow({ where: { slug: "coaching-en-salle" } });
    const featured = await prisma.formula.findUniqueOrThrow({ where: { id: salle.featuredFormulaId ?? "" } });
    assert.equal(featured.label, "Pack de 10 séances");
    assert.equal(featured.offerId, salle.id);
    assert.equal(salle.places, "GYM");
    assert.equal(salle.includes, "Bilan complet de départ\nProgramme écrit\n10 séances d'1 h\nValable 5 mois");

    const bilan = await prisma.offer.findUniqueOrThrow({ where: { slug: "bilan-nutritionnel" } });
    assert.equal(bilan.places, "GYM,ONLINE");
    const carte = await prisma.offer.findUniqueOrThrow({ where: { slug: "prestations-a-la-carte" } });
    assert.equal(carte.featuredFormulaId, null);
    assert.equal(carte.includes, "");

    const threeTimes = await prisma.formula.findFirstOrThrow({ where: { launchPriceCents: 17500 } });
    assert.equal(threeTimes.installments, 3);
    assert.equal(threeTimes.fullPriceCents, 21000);
    const offered = await prisma.formula.findFirstOrThrow({ where: { label: "Séance découverte" } });
    assert.deepEqual([offered.launchPriceCents, offered.fullPriceCents, offered.priceText], [null, null, "Offerte"]);
    assert.equal(offered.durationMin, 45);

    const hidden = await prisma.formula.findMany({ where: { visible: false } });
    assert.equal(hidden.length, 2);
    assert.ok(hidden.every((f) => f.adminNote === "Tarif à confirmer par Anatis avant publication."));
  });

  it("la deuxième exécution ne change rien, même après modification d'un prix", async () => {
    assert.equal(runSeedScript(SEED_ADMIN).code, 0);
    const bilan = await prisma.formula.findFirstOrThrow({ where: { label: "Bilan nutritionnel" } });
    await prisma.formula.update({ where: { id: bilan.id }, data: { launchPriceCents: 9900 } });
    const before = await stamps();
    const rules = await prisma.availabilityRule.findMany({ orderBy: { id: "asc" } });

    const run = runSeedScript(SEED_ADMIN);
    assert.equal(run.code, 0, run.stderr);
    assert.deepEqual(lines(run.stdout), LINES_UNCHANGED);
    assert.deepEqual(await stamps(), before);
    assert.deepEqual(await prisma.availabilityRule.findMany({ orderBy: { id: "asc" } }), rules);
    const after = await prisma.formula.findUniqueOrThrow({ where: { id: bilan.id } });
    assert.equal(after.launchPriceCents, 9900);
    assert.equal(await prisma.user.count(), 1);
    assert.equal(await prisma.formula.count(), 33);
  });

  it("sans compte, un mot de passe trop court arrête le script en code 1 sans rien écrire", async () => {
    const run = runSeedScript({ ...SEED_ADMIN, SEED_ADMIN_PASSWORD: "court" });
    assert.equal(run.code, 1);
    assert.match(run.stderr, /SEED_ADMIN_PASSWORD manquant ou trop court \(12 caractères au moins\)/);
    assert.equal(await prisma.user.count(), 0);
    assert.equal(await prisma.offerFamily.count(), 0);
    assert.equal(await prisma.availabilityRule.count(), 0);

    const missing = runSeedScript({ SEED_ADMIN_EMAIL: "", SEED_ADMIN_NAME: "", SEED_ADMIN_PASSWORD: "" });
    assert.equal(missing.code, 1);
  });

  it("un compte existant dispense des variables SEED_ADMIN_*", async () => {
    await makeAdmin();
    const run = runSeedScript({ SEED_ADMIN_EMAIL: "", SEED_ADMIN_NAME: "", SEED_ADMIN_PASSWORD: "" });
    assert.equal(run.code, 0, run.stderr);
    assert.deepEqual(lines(run.stdout), ["Comptes : déjà présent, inchangé", "Catalogue : créé", "Disponibilités : créé"]);
  });

  it("le script ne contient ni update, ni upsert, ni deleteMany", () => {
    const source = readFileSync("prisma/seed.ts", "utf8");
    assert.doesNotMatch(source, /\.(update|updateMany|upsert|deleteMany|delete)\(/);
  });
});
