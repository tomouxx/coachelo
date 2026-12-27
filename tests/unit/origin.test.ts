import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { assertSameOrigin } from "@/lib/security/origin";

const SITE = process.env.SITE_URL!;

function req(headers: Record<string, string>): Request {
  return new Request(`${SITE}/api/x`, { method: "POST", headers });
}

const forbidden = (err: { code?: string; status?: number }) =>
  err.code === "ForbiddenOrigin" && err.status === 403;

describe("assertSameOrigin", () => {
  it("accepte l'origine du site", () => {
    assert.doesNotThrow(() => assertSameOrigin(req({ origin: SITE })));
  });

  it("refuse une origine différente", () => {
    assert.throws(() => assertSameOrigin(req({ origin: "https://ailleurs.example" })), forbidden);
  });

  it("accepte un Referer seul du site", () => {
    assert.doesNotThrow(() => assertSameOrigin(req({ referer: `${SITE}/admin/tarifs` })));
  });

  it("refuse un Referer d'un autre site", () => {
    assert.throws(() => assertSameOrigin(req({ referer: "https://ailleurs.example/x" })), forbidden);
  });

  it("refuse une requête sans Origin ni Referer", () => {
    assert.throws(() => assertSameOrigin(req({})), forbidden);
  });

  it("refuse l'origine null", () => {
    assert.throws(() => assertSameOrigin(req({ origin: "null", referer: `${SITE}/` })), forbidden);
  });
});
