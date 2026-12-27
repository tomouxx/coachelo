import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { buildNav, isCurrent } from "@/components/site/nav";

describe("buildNav", () => {
  it("quatre entrées sans Blog quand feature.blog vaut false", () => {
    const nav = buildNav({ "feature.blog": "false" });
    assert.deepEqual(
      nav.map((i) => i.href),
      ["/", "/offres", "/a-propos", "/contact"],
    );
    assert.deepEqual(
      nav.map((i) => i.label),
      ["Accueil", "Offres", "À propos", "Contact"],
    );
  });

  it("cinq entrées avec Blog quand feature.blog vaut true", () => {
    const nav = buildNav({ "feature.blog": "true" });
    assert.equal(nav.length, 5);
    assert.deepEqual(nav[4], { href: "/blog", label: "Blog" });
  });
});

describe("isCurrent", () => {
  it("l'accueil n'est courant que sur /", () => {
    assert.equal(isCurrent("/", "/"), true);
    assert.equal(isCurrent("/", "/offres"), false);
  });

  it("une rubrique est courante sur ses sous-pages", () => {
    assert.equal(isCurrent("/offres", "/offres/sport"), true);
    assert.equal(isCurrent("/offres", "/offresx"), false);
  });
});
