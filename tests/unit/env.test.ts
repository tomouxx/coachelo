import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { parseEnv, SESSION_SECRET_MESSAGE, SITE_URL_MESSAGE } from "@/lib/env";

const base = {
  DATABASE_URL: "file:./test.db",
  SESSION_SECRET: "x".repeat(40),
};

describe("env", () => {
  it("SESSION_SECRET absent ou trop court arrête le démarrage", () => {
    assert.throws(() => parseEnv({ DATABASE_URL: "file:./a.db" }), { message: SESSION_SECRET_MESSAGE });
    assert.throws(() => parseEnv({ ...base, SESSION_SECRET: "court" }), { message: SESSION_SECRET_MESSAGE });
  });

  it("applique les valeurs par défaut", () => {
    const env = parseEnv({ ...base, NODE_ENV: "test", SMTP_HOST: "" });
    assert.equal(env.SITE_URL, "http://localhost:3000");
    assert.equal(env.MAIL_TRANSPORT, "fake");
    assert.equal(env.UPLOAD_DIR, "./storage/uploads");
    assert.equal(env.OUTBOX_DIR, "./storage/outbox");
    assert.equal(env.SMTP_HOST, undefined);
    assert.deepEqual(env.ADMIN_EMAILS, []);
  });

  it("choisit smtp par défaut en production", () => {
    assert.equal(parseEnv({ ...base, NODE_ENV: "production", SITE_URL: "https://coachelo.ch" }).MAIL_TRANSPORT, "smtp");
  });

  it("SITE_URL absent arrête le démarrage en production", () => {
    assert.throws(() => parseEnv({ ...base, NODE_ENV: "production" }), { message: SITE_URL_MESSAGE });
    assert.throws(() => parseEnv({ ...base, NODE_ENV: "production", SITE_URL: "" }), { message: SITE_URL_MESSAGE });
    assert.equal(parseEnv({ ...base, NODE_ENV: "development" }).SITE_URL, "http://localhost:3000");
  });

  it("découpe ADMIN_EMAILS et convertit les types", () => {
    const env = parseEnv({
      ...base,
      ADMIN_EMAILS: "a@b.ch, c@d.ch,",
      SMTP_PORT: "587",
      SMTP_SECURE: "false",
      SITE_URL: "https://coachelo.ch/",
    });
    assert.deepEqual(env.ADMIN_EMAILS, ["a@b.ch", "c@d.ch"]);
    assert.equal(env.SMTP_PORT, 587);
    assert.equal(env.SMTP_SECURE, false);
    assert.equal(env.SITE_URL, "https://coachelo.ch");
  });
});
