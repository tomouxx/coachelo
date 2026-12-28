import { strict as assert } from "node:assert";
import { describe, it, mock } from "node:test";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError, RateLimited, Unauthorized, ValidationFailed } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { setSettings } from "@/lib/settings/store";
import { jsonRequest, readJson } from "../helpers/http";

const ctx = { params: Promise.resolve({}) };

describe("handle", () => {
  it("renvoie la réponse du gestionnaire", async () => {
    const res = await handle(async () => json({ ok: true }, 201))(jsonRequest("GET", "/api/x"), ctx);
    assert.equal(res.status, 201);
    assert.equal(res.headers.get("content-type"), "application/json; charset=utf-8");
    assert.deepEqual(await readJson(res), { ok: true });
  });

  it("rend une ApiError en { error, code }", async () => {
    const res = await handle(async () => {
      throw new Unauthorized();
    })(jsonRequest("GET", "/api/x"), ctx);
    assert.equal(res.status, 401);
    assert.deepEqual(await readJson(res), {
      error: "Session expirée. Reconnecte-toi.",
      code: "Unauthorized",
    });
  });

  it("garde les champs et les en-têtes d'une ApiError", async () => {
    const res = await handle(async () => {
      throw new ApiError(409, "Custom", "Conflit.", { a: "b" }, { "x-test": "1" });
    })(jsonRequest("GET", "/api/x"), ctx);
    assert.equal(res.status, 409);
    assert.equal(res.headers.get("x-test"), "1");
    assert.deepEqual(await readJson(res), { error: "Conflit.", code: "Custom", fields: { a: "b" } });
  });

  it("pose Retry-After pour RateLimited", async () => {
    const res = await handle(async () => {
      throw new RateLimited(125);
    })(jsonRequest("GET", "/api/x"), ctx);
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("retry-after"), "125");
    const body = await readJson<{ error: string }>(res);
    assert.equal(body.error, "Trop de demandes. Réessaie dans 3 minutes.");
  });

  it("accorde « minute » au singulier sous 60 secondes", async () => {
    const res = await handle(async () => {
      throw new RateLimited(42);
    })(jsonRequest("GET", "/api/x"), ctx);
    assert.equal(res.headers.get("retry-after"), "42");
    assert.equal((await readJson<{ error: string }>(res)).error, "Trop de demandes. Réessaie dans 1 minute.");
  });

  it("rend UnknownSetting de setSettings en 400", async () => {
    const res = await handle(async () => {
      await setSettings({ inconnu: "x" }, "admin@test.ch");
      return json({});
    })(jsonRequest("PUT", "/api/admin/settings"), ctx);
    assert.equal(res.status, 400);
    assert.deepEqual(await readJson(res), { error: "Réglage inconnu : inconnu.", code: "UnknownSetting" });
  });

  it("rend une ZodError en ValidationFailed avec un message par chemin", async () => {
    const schema = z.object({ email: z.email(), items: z.array(z.object({ n: z.number() })) });
    const res = await handle(async () => {
      schema.parse({ email: "x", items: [{ n: "a" }] });
      return json({});
    })(jsonRequest("POST", "/api/x"), ctx);
    assert.equal(res.status, 400);
    const body = await readJson<{ code: string; fields: Record<string, string> }>(res);
    assert.equal(body.code, "ValidationFailed");
    assert.deepEqual(Object.keys(body.fields).sort(), ["email", "items.0.n"]);
  });

  it("rend l'erreur Prisma P2025 en NotFound", async () => {
    const res = await handle(async () => {
      throw new Prisma.PrismaClientKnownRequestError("absent", {
        code: "P2025",
        clientVersion: "5.22.0",
      });
    })(jsonRequest("GET", "/api/x"), ctx);
    assert.equal(res.status, 404);
    assert.equal((await readJson(res)).code, "NotFound");
  });

  it("rend une exception inconnue en 500 sans son message", async () => {
    const error = mock.method(console, "error", () => {});
    try {
      const res = await handle(async () => {
        throw new TypeError("secret-de-la-base elodie@exemple.ch");
      })(jsonRequest("POST", "/api/x?y=1", { password: "p" }), ctx);
      assert.equal(res.status, 500);
      const text = await res.text();
      assert.deepEqual(JSON.parse(text), { error: "Une erreur est survenue.", code: "Internal" });
      assert.ok(!text.includes("secret"));
      assert.deepEqual(error.mock.calls[0].arguments, ["[api]", "POST", "/api/x", "TypeError"]);
    } finally {
      error.mock.restore();
    }
  });
});

describe("parseJson", () => {
  const schema = z.object({ name: z.string().min(2) });

  it("valide et renvoie les données", async () => {
    assert.deepEqual(await parseJson(jsonRequest("POST", "/x", { name: "Élo" }), schema), {
      name: "Élo",
    });
  });

  it("refuse un autre format que JSON", async () => {
    const req = jsonRequest("POST", "/x", undefined, { "content-type": "text/plain" });
    await assert.rejects(parseJson(req, schema), (err: ValidationFailed) => {
      return err.code === "ValidationFailed" && err.message === "Format de requête inattendu.";
    });
  });

  it("refuse une requête trop volumineuse", async () => {
    const req = jsonRequest("POST", "/x", { name: "x".repeat(100_001) });
    await assert.rejects(parseJson(req, schema), /Requête trop volumineuse/);
    const declared = jsonRequest("POST", "/x", { name: "ab" }, { "content-length": "100001" });
    await assert.rejects(parseJson(declared, schema), /Requête trop volumineuse/);
  });

  it("refuse un JSON illisible", async () => {
    const req = new Request("http://localhost/x", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{oups",
    });
    await assert.rejects(parseJson(req, schema), /Requête illisible/);
  });

  it("laisse passer l'erreur zod, en français", async () => {
    await assert.rejects(parseJson(jsonRequest("POST", "/x", { name: "a" }), schema), (err) => {
      assert.ok(err instanceof z.ZodError);
      assert.match(err.issues[0].message, /[Tt]rop petit|caractère/);
      return true;
    });
  });
});
