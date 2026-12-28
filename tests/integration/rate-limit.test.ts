import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";
import { RateLimited } from "@/lib/http/errors";
import { clientIp, hit, isLimited, key, rateLimit, resetLimit } from "@/lib/security/rate-limit";
import { prisma, resetDb } from "../helpers/db";

const T0 = new Date("2027-01-18T10:00:30Z");
const later = (seconds: number) => new Date(T0.getTime() + seconds * 1000);

describe("limite de fréquence", () => {
  beforeEach(resetDb);

  it("key produit une empreinte sans valeur en clair", () => {
    const k = key("login", "elodie@exemple.ch", "203.0.113.4");
    assert.match(k, /^login:[0-9a-f]{32}$/);
    assert.ok(!k.includes("elodie") && !k.includes("203"));
    assert.equal(k, key("login", "elodie@exemple.ch", "203.0.113.4"));
  });

  it("cinq appels passent, le sixième lève RateLimited avec Retry-After", async () => {
    const k = key("contact", "1.2.3.4");
    for (let i = 0; i < 5; i++) await rateLimit(k, 5, 3600, T0);
    await assert.rejects(rateLimit(k, 5, 3600, T0), (err) => {
      assert.ok(err instanceof RateLimited);
      assert.equal(err.code, "RateLimited");
      assert.equal(err.status, 429);
      assert.equal(err.headers?.["Retry-After"], String(3600 - 30));
      return true;
    });
  });

  it("la fenêtre suivante repart de zéro", async () => {
    const k = key("contact", "1.2.3.4");
    for (let i = 0; i < 5; i++) await rateLimit(k, 5, 3600, T0);
    await assert.rejects(rateLimit(k, 5, 3600, T0), RateLimited);
    await rateLimit(k, 5, 3600, later(3600));
    assert.equal(await hit(k, 3600, later(3600)), 2);
  });

  it("deux clés ne se gênent pas", async () => {
    const a = key("contact", "1.1.1.1");
    const b = key("contact", "2.2.2.2");
    for (let i = 0; i < 5; i++) await rateLimit(a, 5, 3600, T0);
    await rateLimit(b, 5, 3600, T0);
    await assert.rejects(rateLimit(a, 5, 3600, T0), RateLimited);
  });

  it("isLimited lit sans écrire", async () => {
    const k = key("login", "x", "y");
    assert.equal(await isLimited(k, 5, 900, T0), false);
    assert.equal(await prisma.rateLimit.count(), 0);
    for (let i = 0; i < 5; i++) await hit(k, 900, T0);
    assert.equal(await isLimited(k, 5, 900, T0), true);
    assert.equal((await prisma.rateLimit.findFirstOrThrow()).count, 5);
  });

  it("resetLimit efface la clé", async () => {
    const k = key("login", "x", "y");
    for (let i = 0; i < 5; i++) await hit(k, 900, T0);
    await resetLimit(k);
    assert.equal(await isLimited(k, 5, 900, T0), false);
    assert.equal(await prisma.rateLimit.count(), 0);
  });

  it("des appels simultanés comptent chacun une fois", async () => {
    const k = key("booking", "9.9.9.9");
    await Promise.all(Array.from({ length: 4 }, () => hit(k, 3600, T0)));
    assert.equal((await prisma.rateLimit.findFirstOrThrow()).count, 4);
  });

  it("une création supprime les lignes de plus de 24 heures", async () => {
    await hit(key("a"), 60, T0);
    await hit(key("b"), 60, later(25 * 3600));
    assert.equal(await prisma.rateLimit.count(), 1);
  });

  it("clientIp lit la première adresse de x-forwarded-for", () => {
    const r = (h: Record<string, string>) => new Request("http://localhost/", { headers: h });
    assert.equal(clientIp(r({ "x-forwarded-for": " 203.0.113.4 , 10.0.0.1" })), "203.0.113.4");
    assert.equal(clientIp(r({})), "unknown");
    assert.equal(clientIp(r({ "x-forwarded-for": "a".repeat(60) })).length, 45);
  });
});
