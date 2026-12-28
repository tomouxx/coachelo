import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LegalContacts } from "@/components/site/LegalContacts";
import type { Settings } from "@/lib/settings/types";

// Bloc « Coordonnées » des pages légales : le texte légal y renvoie toujours
// (constat J4-qualite-07).

const settings = (over: Record<string, string> = {}) =>
  ({
    "brand.name": "",
    "contact.address": "",
    "contact.email": "",
    "contact.phone": "",
    "contact.instagram": "",
    "contact.hours": "",
    ...over,
  }) as unknown as Settings;

describe("LegalContacts", () => {
  it("sans nom ni coordonnée, le bloc reste et mène à la page Contact", () => {
    const html = renderToStaticMarkup(createElement(LegalContacts, { settings: settings() }));
    assert.ok(html.includes("Coordonnées"));
    assert.match(html, /href="\/contact"/);
  });

  it("avec des coordonnées, le bloc les affiche sans le renvoi à la page Contact", () => {
    const html = renderToStaticMarkup(
      createElement(LegalContacts, { settings: settings({ "brand.name": "Coach", "contact.email": "a@b.ch" }) }),
    );
    assert.ok(html.includes("Coach"));
    assert.ok(html.includes('href="mailto:a@b.ch"'));
    assert.doesNotMatch(html, /href="\/contact"/);
  });
});
