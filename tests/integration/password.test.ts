import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { POST as changePassword } from "@/app/api/admin/account/password/route";
import { DELETE as deleteUser } from "@/app/api/admin/users/[id]/route";
import { GET as listUsers, POST as createUser } from "@/app/api/admin/users/route";
import { verifyPassword } from "@/lib/auth/password";
import { prisma, resetDb } from "../helpers/db";
import { adminRequest, ctx, jsonRequest, readJson, sessionCookie } from "../helpers/http";
import { makeAdmin, TEST_PASSWORD } from "../helpers/seed";

const SITE = process.env.SITE_URL!;
const NEW_PASSWORD = "nouveau-mot-de-passe";

type Body = { code: string; error: string; fields?: Record<string, string> };

describe("POST /api/admin/account/password", () => {
  beforeEach(resetDb);

  it("11 caractères : WeakPassword", async () => {
    const req = await adminRequest("POST", "/api/admin/account/password", {
      currentPassword: TEST_PASSWORD,
      newPassword: "a".repeat(11),
    });
    const res = await changePassword(req, ctx());
    assert.equal(res.status, 400);
    assert.equal((await readJson<Body>(res)).code, "WeakPassword");
  });

  it("plus de 200 caractères : WeakPassword avec le bon message", async () => {
    const req = await adminRequest("POST", "/api/admin/account/password", {
      currentPassword: TEST_PASSWORD,
      newPassword: "a".repeat(201),
    });
    const res = await changePassword(req, ctx());
    assert.equal(res.status, 400);
    const body = await readJson<Body>(res);
    assert.equal(body.code, "WeakPassword");
    assert.equal(body.error, "Le mot de passe doit compter 200 caractères au plus.");
    assert.equal(body.fields?.newPassword, "Le mot de passe doit compter 200 caractères au plus.");
  });

  it("mot de passe actuel faux : signalé sur le champ", async () => {
    const req = await adminRequest("POST", "/api/admin/account/password", {
      currentPassword: "faux",
      newPassword: NEW_PASSWORD,
    });
    const res = await changePassword(req, ctx());
    assert.equal(res.status, 400);
    const body = await readJson<Body>(res);
    assert.equal(body.code, "ValidationFailed");
    assert.equal(body.fields?.currentPassword, "Mot de passe actuel incorrect.");
  });

  it("après changement, l'ancien cookie est refusé et le nouveau accepté", async () => {
    const req = await adminRequest("POST", "/api/admin/account/password", {
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    const oldCookie = req.headers.get("cookie")!;
    const res = await changePassword(req, ctx());
    assert.equal(res.status, 200);
    assert.deepEqual(await readJson(res), { ok: true });

    const user = await prisma.user.findFirstOrThrow();
    assert.ok(await verifyPassword(NEW_PASSWORD, user.passwordHash));

    const withOld = jsonRequest("GET", "/api/admin/users", undefined, { cookie: oldCookie });
    assert.equal((await listUsers(withOld, ctx())).status, 401);

    const newToken = /coachelo_session=([^;]+)/.exec(res.headers.get("set-cookie") ?? "")?.[1];
    assert.ok(newToken);
    const withNew = jsonRequest("GET", "/api/admin/users", undefined, {
      cookie: `coachelo_session=${newToken}`,
    });
    assert.equal((await listUsers(withNew, ctx())).status, 200);
  });

  it("au-delà de cinq essais en 15 minutes : RateLimited", async () => {
    for (let i = 0; i < 5; i++) {
      const req = await adminRequest("POST", "/api/admin/account/password", {
        currentPassword: "faux",
        newPassword: NEW_PASSWORD,
      });
      assert.equal((await changePassword(req, ctx())).status, 400);
    }
    const req = await adminRequest("POST", "/api/admin/account/password", {
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    assert.equal((await changePassword(req, ctx())).status, 429);
  });
});

describe("comptes du back-office", () => {
  beforeEach(resetDb);

  it("GET liste les comptes sans passwordHash", async () => {
    const res = await listUsers(await adminRequest("GET", "/api/admin/users"), ctx());
    assert.equal(res.status, 200);
    const users = await readJson<Record<string, unknown>[]>(res);
    assert.equal(users.length, 1);
    assert.deepEqual(Object.keys(users[0]).sort(), ["createdAt", "email", "id", "name"]);
  });

  it("POST crée un compte, refuse un mot de passe court et un e-mail pris", async () => {
    const ok = await createUser(
      await adminRequest("POST", "/api/admin/users", {
        email: "Second@Test.ch",
        name: "Second",
        password: NEW_PASSWORD,
      }),
      ctx(),
    );
    assert.equal(ok.status, 201);
    const created = await readJson<Record<string, unknown>>(ok);
    assert.equal(created.email, "second@test.ch");
    assert.ok(!("passwordHash" in created));

    const weak = await createUser(
      await adminRequest("POST", "/api/admin/users", { email: "c@test.ch", name: "C", password: "court" }),
      ctx(),
    );
    const weakBody = await readJson<Body>(weak);
    assert.equal(weakBody.code, "WeakPassword");
    assert.equal(weakBody.fields?.password, "Le mot de passe doit compter 12 caractères au moins.");

    const taken = await createUser(
      await adminRequest("POST", "/api/admin/users", {
        email: "second@test.ch",
        name: "Doublon",
        password: NEW_PASSWORD,
      }),
      ctx(),
    );
    assert.equal(taken.status, 400);
    const body = await readJson<Body>(taken);
    assert.equal(body.code, "ValidationFailed");
    assert.ok(body.fields?.email);
    assert.equal(await prisma.user.count(), 2);
  });

  it("DELETE refuse le compte de la session et le dernier compte", async () => {
    const req = await adminRequest("DELETE", "/api/admin/users/x");
    const me = await prisma.user.findFirstOrThrow();
    const self = await deleteUser(req, ctx({ id: me.id }));
    assert.equal(self.status, 409);
    assert.equal((await readJson<Body>(self)).code, "LastAccount");

    const other = await makeAdmin({ email: "autre@test.ch" });
    await prisma.user.delete({ where: { id: me.id } });
    const alone = jsonRequest("DELETE", "/api/admin/users/x", undefined, {
      origin: SITE,
      cookie: await sessionCookie(other),
    });
    const last = await deleteUser(alone, ctx({ id: "inconnu" }));
    assert.equal(last.status, 409);
    assert.equal(await prisma.user.count(), 1);
  });

  it("DELETE supprime un autre compte, puis NotFound", async () => {
    const other = await makeAdmin({ email: "autre@test.ch" });
    const res = await deleteUser(await adminRequest("DELETE", "/api/admin/users/x"), ctx({ id: other.id }));
    assert.equal(res.status, 200);
    assert.equal(await prisma.user.count(), 1);
    await makeAdmin({ email: "troisieme@test.ch" });
    const again = await deleteUser(await adminRequest("DELETE", "/api/admin/users/x"), ctx({ id: other.id }));
    assert.equal(again.status, 404);
  });
});
