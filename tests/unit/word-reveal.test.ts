import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WordReveal } from "@/components/motion/WordReveal";
import { plainText, revealWords } from "@/components/motion/words";

describe("WordReveal", () => {
  it("garde le texte complet en sr-only, sans aria-label, mots en aria-hidden", () => {
    const html = renderToStaticMarkup(createElement(WordReveal, { text: "Bouger mieux, manger juste", as: "p" }));
    assert.ok(html.startsWith("<p>"));
    assert.ok(!html.includes("aria-label"));
    assert.ok(html.includes('<span class="sr-only">Bouger mieux, manger juste</span>'));
    assert.equal(html.match(/aria-hidden="true"/g)?.length, 4);
  });

  it("retire les astérisques du texte lu et marque les mots d'accent", () => {
    const html = renderToStaticMarkup(createElement(WordReveal, { text: "Apprends à *écouter ton corps* chaque jour" }));
    assert.ok(html.includes('<span class="sr-only">Apprends à écouter ton corps chaque jour</span>'));
    assert.equal(html.includes("*"), false);
    assert.equal(html.match(/data-accent=""/g)?.length, 3);
  });
});

describe("revealWords", () => {
  const accents = (text: string) => revealWords(text).filter((w) => w.accent).map((w) => w.text).join(" ");

  it("sans astérisque, la fin de phrase après la dernière virgule prend l'accent", () => {
    assert.equal(
      accents("Je ne te vends pas un programme. Je t'apprends à écouter ton corps, puis à le faire progresser."),
      "puis à le faire progresser.",
    );
  });

  it("aucun accent sans virgule, ni quand la fin de phrase est trop longue", () => {
    assert.equal(accents("Ton corps à ton rythme"), "");
    assert.equal(accents("Bouger, puis manger juste et dormir assez pour tenir toute la semaine"), "");
    assert.equal(accents("Une virgule finale,"), "");
  });

  it("les astérisques l'emportent et peuvent marquer plusieurs passages", () => {
    assert.equal(accents("Je t'apprends à *écouter ton corps*, puis à le *faire progresser*."), "écouter ton corps faire progresser");
    assert.equal(plainText("  Un  *mot*  en   couleur "), "Un mot en couleur");
  });
});
