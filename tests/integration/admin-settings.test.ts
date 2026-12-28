import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { GET, PUT } from "@/app/api/admin/settings/route";
import { REGISTRY } from "@/lib/settings/registry";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, readJson } from "../helpers/http";

type Body = { defs: { key: string }[]; values: Record<string, string>; code?: string; error?: string };

async function put(values: Record<string, unknown>): Promise<Response> {
  return PUT(await adminRequest("PUT", "/api/admin/settings", { values }), ctx());
}

describe("API des réglages", () => {
  beforeEach(resetDb);

  it("GET renvoie le registre et une valeur par clé", async () => {
    const res = await GET(await adminRequest("GET", "/api/admin/settings"), ctx());
    assert.equal(res.status, 200);
    const body = await readJson<Body>(res);
    assert.equal(body.defs.length, REGISTRY.length);
    assert.equal(Object.keys(body.values).length, REGISTRY.length);
    assert.equal(body.values["brand.title"], "Coach sportive & Nutrition");
  });

  it("PUT enregistre les valeurs, avec l'auteur, et renvoie l'état complet", async () => {
    const res = await put({ "brand.title": "Coach & Nutrition", "feature.blog": "true" });
    assert.equal(res.status, 200);
    const body = await readJson<Body>(res);
    assert.equal(body.values["brand.title"], "Coach & Nutrition");
    assert.equal(body.values["feature.blog"], "true");
    assert.equal(body.defs.length, REGISTRY.length);
    const row = await prisma.setting.findUniqueOrThrow({ where: { key: "brand.title" } });
    assert.equal(row.updatedBy, "admin@test.ch");
  });

  it("refuse une clé inconnue en UnknownSetting", async () => {
    const res = await put({ "brand.inconnu": "x" });
    assert.equal(res.status, 400);
    const body = await readJson<Body>(res);
    assert.equal(body.code, "UnknownSetting");
    assert.equal(body.error, "Réglage inconnu : brand.inconnu.");
  });

  it("conserve une valeur vide comme valeur, sans revenir au défaut", async () => {
    await put({ "contact.email": "" });
    const body = await readJson<Body>(await GET(await adminRequest("GET", "/api/admin/settings"), ctx()));
    assert.equal(body.values["contact.email"], "");
  });

  it("refuse un intitulé de 61 caractères", async () => {
    const res = await put({ "brand.title": "x".repeat(61) });
    assert.equal(res.status, 400);
    assert.equal((await readJson<Body>(res)).code, "InvalidSettingValue");
    assert.equal(await prisma.setting.count(), 0);
  });

  it("écrit tout ou rien", async () => {
    const res = await put({ "brand.name": "Élodie", "pricing.launchUntil": "30.04.2027" });
    assert.equal(res.status, 400);
    assert.equal((await readJson<Body>(res)).code, "InvalidSettingValue");
    assert.equal(await prisma.setting.count(), 0);
  });

  it("refuse une valeur qui n'est pas une chaîne", async () => {
    const res = await put({ "feature.blog": true });
    assert.equal(res.status, 400);
    assert.equal((await readJson<Body>(res)).code, "ValidationFailed");
  });
});
