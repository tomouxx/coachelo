import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import nextConfig, { FAMILY_PAGES } from "../../next.config.mjs";
import { CATALOGUE_2027 } from "../../prisma/catalogue-2027";

interface Rewrite {
  source: string;
  destination: string;
}

/** Expression de la réécriture `/offres/:famille(<motif>)`, insensible à la casse comme dans Next.js. */
async function familyRewrite(): Promise<RegExp> {
  assert.ok(nextConfig.rewrites, "rewrites absent de next.config.mjs");
  const rewrites = (await nextConfig.rewrites()) as Rewrite[];
  const rule = rewrites.find((r) => r.source.startsWith("/offres/"));
  assert.ok(rule, "réécriture /offres/ absente");
  assert.equal(rule.destination, "/introuvable");
  const pattern = /^\/offres\/:famille\((.+)\)$/.exec(rule.source);
  assert.ok(pattern, rule.source);
  return new RegExp(`^/offres/(?:${pattern[1]})$`, "i");
}

describe("routage des familles (specs/06 §1, règle 1)", () => {
  it("FAMILY_PAGES vaut les familles de type FAMILY du catalogue 2027", () => {
    const families = CATALOGUE_2027.filter((f) => f.kind === "FAMILY").map((f) => f.slug);
    assert.deepEqual([...FAMILY_PAGES].sort(), families.sort());
  });

  it("les trois familles ne sont pas réécrites", async () => {
    const re = await familyRewrite();
    for (const slug of ["sport", "nutrition", "hybride"]) {
      assert.equal(re.test(`/offres/${slug}`), false, slug);
    }
  });

  it("toute autre adresse sous /offres/ est réécrite vers une route absente", async () => {
    const re = await familyRewrite();
    for (const slug of ["inconnu", "inconnue", "a-la-carte", "sporty", "hybrides", "x"]) {
      assert.equal(re.test(`/offres/${slug}`), true, slug);
    }
    assert.equal(re.test("/offres"), false);
  });
});
