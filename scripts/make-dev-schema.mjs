// Dérive prisma/schema.dev.prisma (SQLite) de prisma/schema.prisma (MySQL).
// Usage : node scripts/make-dev-schema.mjs [--check] [--input <chemin>] [--output <chemin>]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const HEADER = "// GÉNÉRÉ par scripts/make-dev-schema.mjs. Ne pas éditer.";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function deriveDevSchema(source) {
  const body = source
    .replace(/provider\s*=\s*"mysql"/g, 'provider = "sqlite"')
    .replace(/[ \t]*@db\.\w+(\([^)]*\))?/g, "");
  return `${HEADER}\n${body}`;
}

function option(args, name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? resolve(args[i + 1]) : fallback;
}

export function main(args) {
  const input = option(args, "--input", resolve(root, "prisma/schema.prisma"));
  const output = option(args, "--output", resolve(root, "prisma/schema.dev.prisma"));
  const expected = deriveDevSchema(readFileSync(input, "utf8"));

  if (args.includes("--check")) {
    const current = existsSync(output) ? readFileSync(output, "utf8") : null;
    if (current !== expected) {
      console.error(`${output} diffère de ${input}. Lance node scripts/make-dev-schema.mjs.`);
      return 1;
    }
    return 0;
  }

  writeFileSync(output, expected);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
