import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { readFailure } from "@/lib/http/client";

describe("readFailure", () => {
  it("lit { error, code, fields } du corps", async () => {
    const res = new Response(JSON.stringify({ error: "Champs invalides", code: "ValidationFailed", fields: { email: "x" } }), {
      status: 400,
    });
    assert.deepEqual(await readFailure(res), {
      status: 400,
      code: "ValidationFailed",
      message: "Champs invalides",
      fields: { email: "x" },
    });
  });

  it("un corps illisible donne un code et un message vides", async () => {
    assert.deepEqual(await readFailure(new Response("<html>", { status: 502 })), { status: 502, code: "", message: "" });
  });
});
