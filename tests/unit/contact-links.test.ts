import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { contactLinks } from "@/components/site/contact-links";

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
