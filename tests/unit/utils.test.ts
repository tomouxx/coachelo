import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { slugify } from "@/lib/utils";

describe("slugify", () => {
  it("minuscules sans accents, tirets entre les mots", () => {
    assert.equal(slugify("  Équilibre & forme !"), "equilibre-forme");
  });

  it("coupe à 80 caractères sans laisser de tiret final", () => {
    const slug = slugify(`${"a".repeat(79)} suite`);
    assert.equal(slug, "a".repeat(79));
    assert.ok(slug.length <= 80);
  });
});
