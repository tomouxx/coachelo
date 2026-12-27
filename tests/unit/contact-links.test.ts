import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { contactLinks, type ContactLink } from "@/components/site/contact-links";
import { ContactLinkText } from "@/components/site/ContactLinkText";

const settings = (over: Record<string, string> = {}) => ({
  "contact.address": "",
  "contact.email": "",
  "contact.phone": "",
  "contact.instagram": "",
  "contact.hours": "",
  ...over,
});

describe("contactLinks", () => {
  it("n'affiche rien pour des réglages vides ou blancs", () => {
    assert.deepEqual(contactLinks(settings({ "contact.address": "   " })), []);
  });

  it("téléphone vide sans lien tel:", () => {
    const links = contactLinks(settings({ "contact.email": "a@b.ch" }));
    assert.ok(links.every((l) => !l.href?.startsWith("tel:")));
  });

  it("téléphone renseigné : tel: sans espaces", () => {
    const [phone] = contactLinks(settings({ "contact.phone": "+41 79 123 45 67" }));
    assert.deepEqual(phone, { kind: "phone", label: "+41 79 123 45 67", href: "tel:+41791234567" });
  });

  it("e-mail en mailto:", () => {
    const [email] = contactLinks(settings({ "contact.email": " contact@coachelo.ch " }));
    assert.deepEqual(email, { kind: "email", label: "contact@coachelo.ch", href: "mailto:contact@coachelo.ch" });
  });

  it("Instagram invalide ignoré", () => {
    assert.deepEqual(contactLinks(settings({ "contact.instagram": "@coachelo" })), []);
    assert.deepEqual(contactLinks(settings({ "contact.instagram": "http://instagram.com/coachelo" })), []);
  });

  it("@compte extrait de l'adresse Instagram", () => {
    const [ig] = contactLinks(settings({ "contact.instagram": "https://www.instagram.com/coach.elo/" }));
    assert.deepEqual(ig, { kind: "instagram", label: "@coach.elo", href: "https://www.instagram.com/coach.elo/" });
  });

  it("adresse et horaires sans lien, dans l'ordre de la spec", () => {
    const links = contactLinks(
      settings({ "contact.address": "Cugy", "contact.hours": "Lun-Ven", "contact.email": "a@b.ch" }),
    );
    assert.deepEqual(links.map((l) => l.kind), ["address", "email", "hours"]);
    assert.equal(links[0].href, undefined);
    assert.equal(links[2].href, undefined);
  });
});

describe("ContactLinkText", () => {
  const render = (link: ContactLink) =>
    renderToStaticMarkup(createElement(ContactLinkText, { link, linkClassName: "l", textClassName: "t" }));

  it("Instagram s'ouvre dans un nouvel onglet, l'e-mail non", () => {
    assert.equal(
      render({ kind: "instagram", label: "@elo", href: "https://instagram.com/elo" }),
      '<a href="https://instagram.com/elo" class="l" target="_blank" rel="noopener noreferrer">@elo</a>',
    );
    assert.equal(render({ kind: "email", label: "a@b.ch", href: "mailto:a@b.ch" }), '<a href="mailto:a@b.ch" class="l">a@b.ch</a>');
  });

  it("une coordonnée sans lien rend son texte", () => {
    assert.equal(render({ kind: "hours", label: "Lundi" }), '<span class="t">Lundi</span>');
  });
});
