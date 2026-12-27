import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { SignJWT, UnsecuredJWT } from "jose";
import { DUMMY_HASH, verifyPassword } from "@/lib/auth/password";
import { safeReturnPath } from "@/lib/auth/return-path";
import { SESSION_TTL_SECONDS, signSession, verifySession } from "@/lib/auth/session";

const user = { id: "u1", email: "elodie@test.ch", name: "Élodie", passwordHash: "$2a$04$abc" };
const T0 = new Date("2027-01-18T08:00:00Z");

describe("jeton de session", () => {
  it("un jeton signé se relit", async () => {
    const token = await signSession(user, T0);
    assert.deepEqual(await verifySession(token, T0), {
      userId: "u1",
      email: "elodie@test.ch",
      name: "Élodie",
    });
  });

  it("un jeton modifié d'un caractère est refusé", async () => {
    const token = await signSession(user, T0);
    const i = token.length - 5;
    const tampered = token.slice(0, i) + (token[i] === "A" ? "B" : "A") + token.slice(i + 1);
    assert.equal(await verifySession(tampered, T0), null);
  });

  it("un jeton signé avec une autre clé est refusé", async () => {
    const token = await new SignJWT({ email: user.email, name: user.name, ph: "x" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("une-autre-cle-de-quarante-caracteres-xx"));
    assert.equal(await verifySession(token), null);
  });

  it("un jeton de plus de 12 heures est refusé", async () => {
    const token = await signSession(user, T0);
    const almost = new Date(T0.getTime() + (SESSION_TTL_SECONDS - 60) * 1000);
    const after = new Date(T0.getTime() + (SESSION_TTL_SECONDS + 1) * 1000);
    assert.ok(await verifySession(token, almost));
    assert.equal(await verifySession(token, after), null);
  });

  it("un jeton d'algorithme none est refusé", async () => {
    const token = new UnsecuredJWT({ email: user.email, name: user.name, ph: "x" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime("1h")
      .encode();
    assert.equal(await verifySession(token), null);
  });

  it("un jeton absent ou illisible donne null", async () => {
    assert.equal(await verifySession(undefined), null);
    assert.equal(await verifySession("pas-un-jeton"), null);
  });
});

describe("mot de passe et retour", () => {
  it("DUMMY_HASH est un hachage bcrypt de coût 12 qui ne correspond à rien d'usuel", async () => {
    assert.match(DUMMY_HASH, /^\$2[aby]\$12\$/);
    assert.equal(await verifyPassword("motdepasse-de-test", DUMMY_HASH), false);
  });

  it("safeReturnPath ne garde que les chemins du back-office", () => {
    assert.equal(safeReturnPath("/admin/tarifs?x=1"), "/admin/tarifs?x=1");
    assert.equal(safeReturnPath(null), "/admin");
    assert.equal(safeReturnPath("https://ailleurs.example/admin"), "/admin");
    assert.equal(safeReturnPath("/admin//ailleurs.example"), "/admin");
    assert.equal(safeReturnPath("/admin\\ailleurs"), "/admin");
    assert.equal(safeReturnPath("/offres"), "/admin");
  });
});
