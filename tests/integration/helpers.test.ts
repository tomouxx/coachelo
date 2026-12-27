import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, jsonRequest, publicRequest, readJson } from "../helpers/http";
import { clearOutbox, readOutbox } from "../helpers/outbox";
import { makeAdmin, makeCatalog, makeRule, TEST_PASSWORD } from "../helpers/seed";

describe("fixtures de test", () => {
  beforeEach(resetDb);

  it("makeCatalog crée une famille, une offre et deux formules", async () => {
    const { family, offer, slot, request } = await makeCatalog();
    assert.equal(offer.familyId, family.id);
    assert.equal(slot.bookingMode, "SLOT");
    assert.equal(slot.durationMin, 60);
    assert.deepEqual([slot.launchPriceCents, slot.fullPriceCents], [12000, 15000]);
    assert.equal(request.bookingMode, "REQUEST");
    assert.deepEqual([request.launchPriceCents, request.fullPriceCents], [120000, 120000]);
  });

  it("resetDb vide les tables", async () => {
    await makeCatalog();
    await makeAdmin();
    await makeRule(1, 480, 720);
    await resetDb();
    assert.equal(await prisma.formula.count(), 0);
    assert.equal(await prisma.user.count(), 0);
    assert.equal(await prisma.availabilityRule.count(), 0);
  });

  it("makeAdmin enregistre un mot de passe vérifiable", async () => {
    const user = await makeAdmin({ email: "elodie@test.ch" });
    assert.equal(user.email, "elodie@test.ch");
    assert.ok(await bcrypt.compare(TEST_PASSWORD, user.passwordHash));
  });

  it("jsonRequest pose le corps JSON et readJson le relit", async () => {
    const req = jsonRequest("POST", "/api/x", { a: 1 }, { origin: "http://localhost:3000" });
    assert.equal(req.method, "POST");
    assert.equal(req.nextUrl.pathname, "/api/x");
    assert.equal(req.headers.get("content-type"), "application/json");
    assert.equal(req.headers.get("origin"), "http://localhost:3000");
    assert.deepEqual(await req.json(), { a: 1 });
    assert.deepEqual(await readJson(new Response(JSON.stringify({ b: 2 }))), { b: 2 });
  });

  it("publicRequest pose l'origine du site, sans cookie", async () => {
    const req = publicRequest("POST", "/api/contact", { a: 1 });
    assert.equal(req.headers.get("origin"), process.env.SITE_URL);
    assert.equal(req.headers.get("cookie"), null);
    assert.equal(publicRequest("GET", "/x", undefined, { origin: "https://autre.ch" }).headers.get("origin"), "https://autre.ch");
  });

  it("adminRequest pose le cookie de session et l'origine du site", async () => {
    const req = await adminRequest("POST", "/api/admin/x", { a: 1 });
    assert.equal(req.headers.get("origin"), process.env.SITE_URL);
    assert.ok(req.cookies.get("coachelo_session")?.value);
    await adminRequest("GET", "/api/admin/x");
    assert.equal(await prisma.user.count(), 1);
  });

  it("readOutbox lit les messages du dossier de la boîte d'envoi", () => {
    clearOutbox();
    assert.deepEqual(readOutbox(), []);
    const dir = process.env.OUTBOX_DIR!;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "1.json"), JSON.stringify({ to: "a@b.ch" }));
    assert.deepEqual(readOutbox(), [{ to: "a@b.ch" }]);
    clearOutbox();
  });
});
