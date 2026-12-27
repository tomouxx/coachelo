import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { deriveDevSchema, HEADER } from "../../scripts/make-dev-schema.mjs";

const SAMPLE = `datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model Note {
  id    String @id @default(cuid())
  body  String @db.Text
  title String @db.VarChar(191)
}
`;

const script = resolve("scripts/make-dev-schema.mjs");
const dir = mkdtempSync(join(tmpdir(), "make-dev-schema-"));
after(() => rmSync(dir, { recursive: true, force: true }));

function run(...args: string[]) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
}

describe("make-dev-schema", () => {
  it("remplace le fournisseur mysql par sqlite", () => {
    const out: string = deriveDevSchema(SAMPLE);
    assert.match(out, /provider = "sqlite"/);
    assert.doesNotMatch(out, /mysql/);
  });

  it("supprime tout attribut @db", () => {
    const out: string = deriveDevSchema(SAMPLE);
    assert.doesNotMatch(out, /@db\./);
    assert.match(out, /body {2}String\n/);
    assert.match(out, /title String\n/);
  });

  it("ajoute l'en-tête de fichier généré", () => {
    const out: string = deriveDevSchema(SAMPLE);
    assert.equal(out.split("\n")[0], HEADER);
  });

  it("--check sort en code 1 si le fichier diffère, 0 sinon", () => {
    const input = join(dir, "schema.prisma");
    const output = join(dir, "schema.dev.prisma");
    writeFileSync(input, SAMPLE);

    assert.equal(run("--check", "--input", input, "--output", output).status, 1);
    assert.equal(run("--input", input, "--output", output).status, 0);
    assert.equal(readFileSync(output, "utf8"), deriveDevSchema(SAMPLE));
    assert.equal(run("--check", "--input", input, "--output", output).status, 0);

    writeFileSync(output, readFileSync(output, "utf8") + "\n// modifié à la main\n");
    assert.equal(run("--check", "--input", input, "--output", output).status, 1);
  });

  it("le schéma de développement du dépôt est à jour", () => {
    assert.equal(run("--check").status, 0);
  });
});
