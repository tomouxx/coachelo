import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

// prisma/mysql-init.sql, plan de repli du guide de déploiement (specs/09 T8.6),
// reste la sortie exacte de `prisma migrate diff` sur le schéma MySQL
// (constat J4-qualite-09). Après un changement de schéma :
//   npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/mysql-init.sql

describe("prisma/mysql-init.sql", () => {
  it("correspond au schéma prisma/schema.prisma", () => {
    const res = spawnSync(
      process.execPath,
      [
        resolve("node_modules/prisma/build/index.js"),
        "migrate", "diff", "--from-empty", "--to-schema-datamodel", "prisma/schema.prisma", "--script",
      ],
      { encoding: "utf8" },
    );
    assert.equal(res.status, 0, res.stderr);
    assert.equal(readFileSync("prisma/mysql-init.sql", "utf8"), res.stdout, "mysql-init.sql à régénérer");
  });

  it("crée une table par modèle", () => {
    const sql = readFileSync("prisma/mysql-init.sql", "utf8");
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    assert.equal(sql.match(/CREATE TABLE/g)?.length, schema.match(/^model\s/gm)?.length);
  });
});
