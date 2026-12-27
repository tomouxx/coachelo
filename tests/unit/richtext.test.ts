import { strict as assert } from "node:assert";
import { describe, it, mock } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RichText, renderNode } from "@/lib/richtext/render";
import {
  faqSchema,
  normalizeRichText,
  parseFaq,
  parseRichText,
  plainText,
} from "@/lib/richtext/schema";
import { ApiError, InvalidSettingValue } from "@/lib/http/errors";

const doc = (...content: unknown[]) => JSON.stringify({ type: "doc", content });
const para = (text: string, extra: Record<string, unknown> = {}) => ({
  type: "paragraph",
  ...extra,
  content: [{ type: "text", text }],
});
const linked = (href: string) =>
  doc({ type: "paragraph", content: [{ type: "text", text: "lien", marks: [{ type: "link", attrs: { href } }] }] });

function render(raw: string): string {
  return renderToStaticMarkup(createElement(RichText, { raw }));
}

describe("richtext, schéma", () => {
  it("conserve un document valide avec titres, listes imbriquées et marques", () => {
    const raw = doc(
      { type: "heading", attrs: { level: 3, textAlign: "center" }, content: [{ type: "text", text: "Titre" }] },
      para("Texte", { attrs: { textAlign: "justify" } }),
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              para("Un"),
              { type: "orderedList", content: [{ type: "listItem", content: [para("Un point un")] }] },
            ],
          },
        ],
      },
      { type: "paragraph", content: [{ type: "text", text: "Gras", marks: [{ type: "bold" }, { type: "italic" }] }, { type: "hardBreak" }] },
    );
    const parsed = parseRichText(raw);
    assert.ok(parsed);
    assert.equal(JSON.stringify(parsed), raw);
    assert.equal(plainText(parsed), "Titre\nTexte\nUn\nUn point un\nGras\n".trim());
  });

  it("refuse un nœud image, un nœud inconnu et un titre de niveau 2", () => {
    assert.throws(() => parseRichText(doc({ type: "image", attrs: { src: "https://x.ch/a.png" } })), InvalidSettingValue);
    assert.throws(() => parseRichText(doc({ type: "blockquote", content: [para("x")] })), InvalidSettingValue);
    assert.throws(
      () => parseRichText(doc({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "x" }] })),
      InvalidSettingValue,
    );
  });

  it("refuse un lien javascript: et accepte http, https et mailto", () => {
    assert.throws(() => parseRichText(linked("javascript:alert(1)")), InvalidSettingValue);
    assert.throws(() => parseRichText(linked("data:text/html,x")), InvalidSettingValue);
    for (const href of ["http://a.ch", "https://a.ch", "mailto:a@b.ch"]) assert.ok(parseRichText(linked(href)));
  });

  it("retire les clés inconnues", () => {
    const parsed = parseRichText(doc({ ...para("x"), id: 3, attrs: { textAlign: "left", color: "red" } }));
    assert.deepEqual(parsed, { type: "doc", content: [{ type: "paragraph", attrs: { textAlign: "left" }, content: [{ type: "text", text: "x" }] }] });
  });

  it("refuse un JSON invalide et un document trop long, renvoie null pour une chaîne vide", () => {
    assert.equal(parseRichText(""), null);
    assert.throws(
      () => parseRichText("{"),
      (err: unknown) => err instanceof InvalidSettingValue && err instanceof ApiError && err.status === 400,
    );
    assert.throws(() => parseRichText(doc(para("x".repeat(61_000)))), InvalidSettingValue);
    assert.throws(() => parseRichText("{", "Mentions légales"), { message: "Valeur invalide pour Mentions légales." });
  });

  it("un document sans texte est stocké vide", () => {
    assert.equal(normalizeRichText(doc({ type: "paragraph" }, { type: "bulletList", content: [] })), "");
    assert.equal(normalizeRichText(doc({ ...para("x"), extra: 1 })), doc(para("x")));
  });

  it("FAQ : valide, nettoyée, refusée au-delà de 20 entrées", () => {
    assert.deepEqual(parseFaq(JSON.stringify([{ q: " Q ? ", a: " R. " }])), [{ q: "Q ?", a: "R." }]);
    assert.deepEqual(parseFaq(""), []);
    const items = Array.from({ length: 21 }, (_, i) => ({ q: `Q${i}`, a: "R" }));
    assert.equal(faqSchema.safeParse(items).success, false);
    assert.throws(() => parseFaq(JSON.stringify(items)), InvalidSettingValue);
  });
});

describe("richtext, rendu", () => {
  it("un nœud inconnu ne rend rien", () => {
    assert.equal(renderNode({ type: "image", attrs: { src: "x" } }, 0), null);
    const markup = renderToStaticMarkup(
      createElement("div", null, renderNode({ type: "paragraph", content: [{ type: "text", text: "a" }, { type: "iframe" }] }, 0)),
    );
    assert.equal(markup, "<div><p>a</p></div>");
  });

  it("un document qui contient un nœud inconnu est ignoré et journalisé sans contenu", () => {
    const warn = mock.method(console, "warn", () => {});
    try {
      assert.equal(render(doc(para("secret"), { type: "image" })), "");
      assert.deepEqual(warn.mock.calls[0].arguments, ["richtext: document ignoré"]);
    } finally {
      warn.mock.restore();
    }
  });

  it("paragraphe justifié, centré et titre", () => {
    const html = render(
      doc(
        para("J", { attrs: { textAlign: "justify" } }),
        para("C", { attrs: { textAlign: "center" } }),
        { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "T" }] },
      ),
    );
    assert.equal(html, '<div><p class="rt-justify">J</p><p class="text-center">C</p><h3>T</h3></div>');
  });

  it("lien https avec rel et target, lien mailto sans target", () => {
    assert.match(render(linked("https://a.ch")), /<a href="https:\/\/a.ch" rel="noopener noreferrer" target="_blank">lien<\/a>/);
    const mail = render(linked("mailto:a@b.ch"));
    assert.match(mail, /rel="noopener noreferrer"/);
    assert.doesNotMatch(mail, /target=/);
  });

  it("listes, marques et saut de ligne", () => {
    const html = render(
      doc(
        { type: "orderedList", content: [{ type: "listItem", content: [para("Un")] }] },
        { type: "paragraph", content: [{ type: "text", text: "G", marks: [{ type: "bold" }] }, { type: "hardBreak" }, { type: "text", text: "I", marks: [{ type: "italic" }] }] },
      ),
    );
    assert.equal(html, "<div><ol><li><p>Un</p></li></ol><p><strong>G</strong><br/><em>I</em></p></div>");
  });

  it("le texte <script> est rendu échappé", () => {
    const html = render(doc(para("<script>alert(1)</script>")));
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(!html.includes("<script>"));
  });

  it("JSON invalide ou chaîne vide rend une chaîne vide", () => {
    const warn = mock.method(console, "warn", () => {});
    try {
      assert.equal(render("{"), "");
      assert.equal(render(""), "");
    } finally {
      warn.mock.restore();
    }
  });
});
