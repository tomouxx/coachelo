import { strict as assert } from "node:assert";
import { describe, it, mock } from "node:test";
import { GET } from "@/app/api/health/route";
import { prisma } from "@/lib/db";
import { jsonRequest } from "../helpers/http";

const ctx = { params: Promise.resolve({}) };

describe("GET /api/health", () => {
  it("répond { ok: true } quand la base répond, sans autre information", async () => {
    const res = await GET(jsonRequest("GET", "/api/health"), ctx);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.deepEqual(await res.json(), { ok: true });
  });

  it("répond 500 avec le message neutre quand la base ne répond pas", async () => {
    const restore = mock.method(prisma, "$queryRaw", async () => {
      throw new Error("connexion refusée à mysql://secret@hote");
    });
    const silence = mock.method(console, "error", () => {});
    try {
      const res = await GET(jsonRequest("GET", "/api/health"), ctx);
      assert.equal(res.status, 500);
      const body = await res.json();
      assert.equal(body.ok, undefined);
      assert.ok(!JSON.stringify(body).includes("mysql"));
    } finally {
      restore.mock.restore();
      silence.mock.restore();
    }
  });
});
