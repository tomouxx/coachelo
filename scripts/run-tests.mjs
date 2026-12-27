// Prépare une base SQLite jetable puis lance node:test (specs/08 §1).
// Usage : npm test [-- <filtre>]
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const devSchema = "prisma/schema.dev.prisma";
const prismaBin = join(root, "node_modules", ".bin", "prisma");

function listTests(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listTests(path);
    return entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

function run(command, args, env) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`Échec de : ${command} ${args.join(" ")}`);
  }
}

function clientIsSqlite() {
  const generated = join(root, "node_modules", ".prisma", "client", "schema.prisma");
  return existsSync(generated) && /provider\s*=\s*"sqlite"/.test(readFileSync(generated, "utf8"));
}

const filter = process.argv[2];
const files = listTests(join(root, "tests"))
  .map((f) => relative(root, f).split(sep).join("/"))
  .filter((f) => !filter || f.includes(filter))
  .sort();

if (files.length === 0) {
  console.log(`0 fichier de test trouvé${filter ? ` pour « ${filter} »` : ""}.`);
  process.exit(0);
}

const storage = mkdtempSync(join(tmpdir(), "coachelo-tests-"));
const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: "file:./test.db?connection_limit=1",
  MAIL_TRANSPORT: "fake",
  SESSION_SECRET: "test-secret-0123456789-abcdefghij-0123456",
  SITE_URL: "http://localhost:3000",
  UPLOAD_DIR: join(storage, "uploads"),
  OUTBOX_DIR: join(storage, "outbox"),
  PRISMA_HIDE_UPDATE_MESSAGE: "1",
};

let code = 1;
try {
  run(process.execPath, ["scripts/make-dev-schema.mjs"], env);
  rmSync(join(root, "prisma", "test.db"), { force: true });
  rmSync(join(root, "prisma", "test.db-journal"), { force: true });
  if (!clientIsSqlite()) run(prismaBin, ["generate", "--schema", devSchema], env);
  run(prismaBin, ["db", "push", "--schema", devSchema, "--skip-generate"], env);

  console.log(`${files.length} fichier(s) de test.`);
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--test", "--test-concurrency=1", ...files],
    { cwd: root, env, stdio: "inherit" },
  );
  code = result.status ?? 1;
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
} finally {
  rmSync(storage, { recursive: true, force: true });
}
process.exit(code);
