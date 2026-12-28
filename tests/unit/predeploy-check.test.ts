import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { invalidValue, main, missingVars, nodeIsRecent } from "../../scripts/predeploy-check.mjs";

const complete = {
  DATABASE_URL: process.env.DATABASE_URL,
  SESSION_SECRET: "x".repeat(40),
  SITE_URL: "https://test.exemple.ch",
  ADMIN_EMAILS: "elodie@exemple.ch",
  MAIL_TRANSPORT: "smtp",
  SMTP_HOST: "mail.exemple.ch",
  SMTP_USER: "site@exemple.ch",
  SMTP_PASSWORD: "secret",
  SMTP_FROM: "site@exemple.ch",
};

async function run(env: Record<string, string | undefined>) {
  const lines: string[] = [];
  const code = await main(env, (line: string) => lines.push(line));
  return { code, lines };
}

describe("scripts/predeploy-check.mjs", () => {
  it("compare la version de Node au plancher 20.9.0", () => {
    assert.equal(nodeIsRecent("v20.9.0"), true);
    assert.equal(nodeIsRecent("v22.1.0"), true);
    assert.equal(nodeIsRecent("v20.8.9"), false);
    assert.equal(nodeIsRecent("v18.20.0"), false);
  });

  it("exige SMTP sauf avec MAIL_TRANSPORT=fake", () => {
    const noSmtp = { ...complete, SMTP_HOST: "", SMTP_USER: "", SMTP_PASSWORD: "", SMTP_FROM: "" };
    assert.deepEqual(missingVars({ ...noSmtp, UPLOAD_DIR: "/u", MAIL_TRANSPORT: "fake" }), []);
    assert.deepEqual(missingVars({ ...noSmtp, UPLOAD_DIR: "/u" }), [
      "SMTP_HOST",
      "SMTP_USER",
      "SMTP_PASSWORD",
      "SMTP_FROM",
    ]);
    assert.deepEqual(missingVars({ ...complete, UPLOAD_DIR: " ", SITE_URL: "" }), ["SITE_URL", "UPLOAD_DIR"]);
  });

  it("sort en code 1 en nommant les variables manquantes, environnement vide", () => {
    const res = spawnSync(process.execPath, ["scripts/predeploy-check.mjs"], {
      env: { PATH: process.env.PATH, NODE_ENV: "production" },
      encoding: "utf8",
    });
    assert.equal(res.status, 1);
    assert.match(res.stdout, /MANQUE {2}variables absentes ou vides : DATABASE_URL, SESSION_SECRET, SITE_URL/);
  });

  it("refuse un SESSION_SECRET trop court avant de toucher à la base", async () => {
    const { code, lines } = await run({ ...complete, UPLOAD_DIR: "/u", SESSION_SECRET: "court" });
    assert.equal(code, 1);
    assert.match(lines.at(-1)!, /SESSION_SECRET trop court \(5 caractères, 32 au moins\)/);
  });

  it("refuse un SITE_URL que parseEnv ou le guide refuseraient", () => {
    assert.equal(invalidValue(complete), null);
    assert.match(invalidValue({ ...complete, SITE_URL: "coachelo.ch" }) ?? "", /pas une adresse valide/);
    assert.match(invalidValue({ ...complete, SITE_URL: "http://coachelo.ch" }) ?? "", /https/);
    assert.match(invalidValue({ ...complete, SITE_URL: "https://coachelo.ch/" }) ?? "", /barre/);
  });

  it("refuse un MAIL_TRANSPORT inconnu ou fake, accepte smtp ou absent", () => {
    assert.match(invalidValue({ ...complete, MAIL_TRANSPORT: "SMTP" }) ?? "", /il faut smtp/);
    assert.match(invalidValue({ ...complete, MAIL_TRANSPORT: "fake" }) ?? "", /aucune notification/);
    assert.equal(invalidValue({ ...complete, MAIL_TRANSPORT: undefined }), null);
  });

  it("s'arrête sur SITE_URL mal formé avant de toucher à la base", async () => {
    const { code, lines } = await run({ ...complete, UPLOAD_DIR: "/u", SITE_URL: "coachelo.ch" });
    assert.equal(code, 1);
    assert.match(lines.at(-1)!, /^MANQUE {2}SITE_URL/);
  });

  it("se connecte à la base de env.DATABASE_URL, pas à celle du processus", async () => {
    const dir = mkdtempSync(join(tmpdir(), "predeploy-"));
    try {
      const { code, lines } = await run({
        ...complete,
        DATABASE_URL: `file:${join(dir, "absent", "dossier", "base.db")}`,
        UPLOAD_DIR: join(dir, "uploads"),
      });
      assert.equal(code, 1, lines.join("\n"));
      assert.match(lines.at(-1)!, /connexion à la base impossible/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("passe tous les contrôles et ne laisse aucun fichier dans UPLOAD_DIR", async () => {
    const dir = mkdtempSync(join(tmpdir(), "predeploy-"));
    try {
      const upload = join(dir, "uploads");
      const { code, lines } = await run({ ...complete, UPLOAD_DIR: upload });
      assert.equal(code, 0, lines.join("\n"));
      assert.equal(lines.length, 7);
      assert.ok(lines.slice(0, 6).every((l) => l.startsWith("ok ")));
      assert.ok(existsSync(upload));
      assert.deepEqual(readdirSync(upload), []);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
