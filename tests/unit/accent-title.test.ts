import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AccentTitle } from "@/components/site/AccentTitle";

const render = (title: string, accent: string) => renderToStaticMarkup(createElement(AccentTitle, { title, accent }));

describe("AccentTitle", () => {
  it("joint le titre et l'accent par une espace, l'accent en <em>", () => {
    assert.equal(render("Parlons de", "toi"), "Parlons de <em>toi</em>");
  });

  it("sans accent, ni <em> vide ni espace finale", () => {
    assert.equal(render("Parlons de toi", ""), "Parlons de toi");
    assert.equal(render("Parlons de toi", "  "), "Parlons de toi");
  });
});
