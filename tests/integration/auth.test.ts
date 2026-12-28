import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { verifySession } from "@/lib/auth/session";
import { prisma, resetDb } from "../helpers/db";
import { ctx, jsonRequest, readJson } from "../helpers/http";
import { makeAdmin, TEST_PASSWORD } from "../helpers/seed";

const SITE = process.env.SITE_URL!;
const IP = "203.0.113.7";

function loginRequest(body: unknown, headers: Record<string, string> = {}) {
  return jsonRequest("POST", "/api/auth/login", body, {
    origin: SITE,
    "x-forwarded-for": IP,
    ...headers,
  });
}

function sessionToken(res: Response): string | undefined {
  const header = res.headers.get("set-cookie") ?? "";
  return /coachelo_session=([^;]*)/.exec(header)?.[1];
}

describe("POST /api/auth/login", () => {
  beforeEach(resetDb);

  it("bon mot de passe : 200, nom et cookie httpOnly", async () => {
    const user = await makeAdmin({ email: "elodie@test.ch", name: "Élodie" });
    const res = await login(loginRequest({ email: " Elodie@Test.ch ", password: TEST_PASSWORD }), ctx());
    assert.equal(res.status, 200);
    assert.deepEqual(await readJson(res), { ok: true, name: "Élodie" });
    const cookie = res.headers.get("set-cookie") ?? "";
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=lax/i);
    assert.match(cookie, /Path=\//);
    assert.match(cookie, /Max-Age=43200/);
    const session = await verifySession(sessionToken(res));
    assert.equal(session?.userId, user.id);
  });

  it("e-mail inconnu et mot de passe faux : même statut, même corps", async () => {
    await makeAdmin({ email: "elodie@test.ch" });
    const wrong = await login(loginRequest({ email: "elodie@test.ch", password: "faux" }), ctx());
    const unknown = await login(loginRequest({ email: "personne@test.ch", password: "faux" }), ctx());
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, wrong.status);
    const body = await readJson(wrong);
    assert.deepEqual(body, { error: "E-mail ou mot de passe incorrect.", code: "InvalidCredentials" });
    assert.deepEqual(await readJson(unknown), body);
    assert.equal(wrong.headers.get("set-cookie"), null);
  });

  it("cinq échecs puis le bon mot de passe : AccountLocked", async () => {
    await makeAdmin({ email: "elodie@test.ch" });
    for (let i = 0; i < 5; i++) {
      const res = await login(loginRequest({ email: "elodie@test.ch", password: "faux" }), ctx());
      assert.equal(res.status, 401);
    }
    const res = await login(loginRequest({ email: "elodie@test.ch", password: TEST_PASSWORD }), ctx());
    assert.equal(res.status, 429);
    assert.deepEqual(await readJson(res), {
      error: "Trop de tentatives. Réessaie dans 15 minutes.",
      code: "AccountLocked",
    });
    assert.equal(res.headers.get("set-cookie"), null);

    const other = await login(
      loginRequest({ email: "elodie@test.ch", password: TEST_PASSWORD }, { "x-forwarded-for": "198.51.100.1" }),
      ctx(),
    );
    assert.equal(other.status, 200);
  });

  it("un succès remet le compteur d'échecs à zéro", async () => {
    await makeAdmin({ email: "elodie@test.ch" });
    for (let i = 0; i < 4; i++) {
      await login(loginRequest({ email: "elodie@test.ch", password: "faux" }), ctx());
    }
    await login(loginRequest({ email: "elodie@test.ch", password: TEST_PASSWORD }), ctx());
    await login(loginRequest({ email: "elodie@test.ch", password: "faux" }), ctx());
    const res = await login(loginRequest({ email: "elodie@test.ch", password: TEST_PASSWORD }), ctx());
    assert.equal(res.status, 200);
  });

  it("origine étrangère : 403 sans toucher au compteur", async () => {
    await makeAdmin({ email: "elodie@test.ch" });
    const res = await login(
      loginRequest({ email: "elodie@test.ch", password: TEST_PASSWORD }, { origin: "https://ailleurs.example" }),
      ctx(),
    );
    assert.equal(res.status, 403);
    assert.equal((await readJson(res)).code, "ForbiddenOrigin");
    assert.equal(await prisma.rateLimit.count(), 0);
  });

  it("corps invalide : 400 ValidationFailed, compté par la limite par adresse", async () => {
    const res = await login(loginRequest({ email: "pas-une-adresse", password: "" }), ctx());
    assert.equal(res.status, 400);
    const body = await readJson<{ code: string; fields: Record<string, string> }>(res);
    assert.equal(body.code, "ValidationFailed");
    assert.ok(body.fields.email && body.fields.password);
    assert.equal(await prisma.rateLimit.count(), 1);
  });

  it("au-delà de 20 essais par adresse en 15 minutes : RateLimited", async () => {
    for (let i = 0; i < 20; i++) await login(loginRequest({}), ctx());
    const res = await login(loginRequest({}), ctx());
    assert.equal(res.status, 429);
    assert.equal((await readJson(res)).code, "RateLimited");
    assert.ok(Number(res.headers.get("retry-after")) > 0);
  });
});

describe("POST /api/auth/logout", () => {
  it("efface le cookie sans exiger de session", async () => {
    const res = await logout(jsonRequest("POST", "/api/auth/logout", undefined, { origin: SITE }), ctx());
    assert.equal(res.status, 200);
    assert.deepEqual(await readJson(res), { ok: true });
    const cookie = res.headers.get("set-cookie") ?? "";
    assert.match(cookie, /coachelo_session=;/);
    assert.match(cookie, /Max-Age=0/);
  });

  it("origine étrangère : 403", async () => {
    const res = await logout(
      jsonRequest("POST", "/api/auth/logout", undefined, { origin: "https://ailleurs.example" }),
      ctx(),
    );
    assert.equal(res.status, 403);
  });
});
