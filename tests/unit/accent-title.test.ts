import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AccentTitle } from "@/components/site/AccentTitle";

const render = (title: string, accent: string, emphasis = true) =>
  renderToStaticMarkup(createElement(AccentTitle, { title, accent, emphasis }));

describe("AccentTitle", () => {
  it("joint le titre et l'accent par une espace, l'accent en <em>", () => {
    assert.equal(render("Parlons de", "toi"), "Parlons de <em>toi</em>");
  });

  it("sans mise en avant, la fin du titre s'écrit comme le reste", () => {
    assert.equal(render("Parlons de", "toi", false), "Parlons de toi");
    assert.equal(render("Parlons de toi", " ", false), "Parlons de toi");
  });

  it("sans accent, ni <em> vide ni espace finale", () => {
    assert.equal(render("Parlons de toi", ""), "Parlons de toi");
    assert.equal(render("Parlons de toi", "  "), "Parlons de toi");
  });
});
