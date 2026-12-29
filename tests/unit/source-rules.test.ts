import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, it } from "node:test";

// Contrôles sur le dépôt (specs/06 §10) : motifs interdits dans src/, ou
// permis dans un seul endroit.

const ROOT = process.cwd();
const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs|css)$/;

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(path);
    return SOURCE_EXT.test(entry.name) ? [path] : [];
  });
}

const sources = listFiles(join(ROOT, "src")).map((path) => ({
  path: relative(ROOT, path).split(sep).join("/"),
  text: readFileSync(path, "utf8"),
}));

function filesMatching(pattern: RegExp): string[] {
  return sources.filter((f) => pattern.test(f.text)).map((f) => f.path);
}

const rules: Array<{ name: string; pattern: RegExp; allowed: (path: string) => boolean }> = [
  { name: "background-attachment", pattern: /background-attachment/, allowed: () => false },
  { name: "images.unsplash.com", pattern: /images\.unsplash\.com/, allowed: () => false },
  {
    name: 'addEventListener("scroll"',
    pattern: /addEventListener\(\s*["']scroll["']/,
    allowed: (path) => path === "src/components/motion/MotionRoot.tsx",
  },
  {
    name: "dangerouslySetInnerHTML",
    pattern: /dangerouslySetInnerHTML/,
    allowed: (path) => path.startsWith("src/app/(public)/blog/") || path === "src/components/site/JsonLd.tsx",
  },
  { name: "Personal Trainer", pattern: /Personal Trainer/, allowed: () => false },
  {
    name: "tiret cadratin (textes d'interface)",
    pattern: /\u2014/,
    allowed: (path) => !path.startsWith("src/app/") && !path.startsWith("src/components/"),
  },
];

describe("règles du code source", () => {
  it("parcourt les fichiers de src/", () => {
    assert.ok(sources.length > 50);
  });

  for (const rule of rules) {
    it(`${rule.name} n'apparaît qu'aux endroits permis`, () => {
      const offenders = filesMatching(rule.pattern).filter((path) => !rule.allowed(path));
      assert.deepEqual(offenders, []);
    });
  }
});
