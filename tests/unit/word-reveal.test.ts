import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WordReveal } from "@/components/motion/WordReveal";

describe("WordReveal", () => {
  it("garde le texte complet en sr-only, sans aria-label, mots en aria-hidden", () => {
    const html = renderToStaticMarkup(createElement(WordReveal, { text: "Bouger mieux, manger juste", as: "p" }));
    assert.ok(html.startsWith("<p>"));
    assert.ok(!html.includes("aria-label"));
    assert.ok(html.includes('<span class="sr-only">Bouger mieux, manger juste</span>'));
    assert.equal(html.match(/aria-hidden="true"/g)?.length, 4);
  });
});
