import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { normalizeRichText, parseRichText, plainText } from "@/lib/richtext/schema";
import { findSetting } from "@/lib/settings/registry";

// Textes légaux par défaut (specs/09 T8.4, specs/06 §6.6 et §8.6).

const KEYS = ["legal.mentions", "legal.privacy", "legal.cgv"] as const;

function text(key: (typeof KEYS)[number]): string {
  const def = findSetting(key);
  assert.ok(def, `${key} absent du registre`);
  const doc = parseRichText(def.default);
  assert.ok(doc, `${key} vide`);
  return plainText(doc);
}

function headings(key: (typeof KEYS)[number]): string[] {
  const doc = parseRichText(findSetting(key)?.default ?? "");
  return (doc?.content ?? [])
    .filter((b) => b.type === "heading")
    .map((b) => (b.content ?? []).map((i) => (i.type === "text" ? i.text : "")).join(""));
}

function assertAll(haystack: string, needles: string[], key: string) {
  for (const needle of needles) assert.ok(haystack.includes(needle), `« ${needle} » absent de ${key}`);
}

describe("textes légaux par défaut", () => {
  for (const key of KEYS) {
    it(`${key} est un texte riche valide, déjà normalisé`, () => {
      const def = findSetting(key);
      assert.equal(def?.type, "richtext");
      assert.equal(normalizeRichText(def?.default ?? ""), def?.default);
    });

    it(`${key} ne renvoie à aucun texte à rédiger et n'invente aucune coordonnée`, () => {
      const t = text(key);
      assert.doesNotMatch(t, /à rédiger|à compléter|TODO/i);
      assert.doesNotMatch(t, /\d{3}\s?\d{2}\s?\d{2}|\+41|CHE-|@|\b\d{4}\s+[A-ZÉ][a-z]/, "téléphone, IDE, e-mail ou NPA");
      assert.doesNotMatch(t, /Personal Trainer|domicile|Élodie|Duhayon/i);
      assert.doesNotMatch(t, /—/, "tiret cadratin");
      assert.doesNotMatch(t, /\bvous\b|\bvotre\b|\bvos\b/i, "vouvoiement");
    });

    it(`${key} rappelle dans son aide la relecture en droit suisse`, () => {
      assert.match(findSetting(key)?.help ?? "", /relire.*droit suisse.*mise en ligne/);
    });
  }

  it("les mentions légales nomment l'hébergeur et le droit applicable", () => {
    assert.deepEqual(headings("legal.mentions"), [
      "Éditrice", "Hébergement", "Propriété intellectuelle", "Responsabilité", "Droit applicable",
    ]);
    assertAll(text("legal.mentions"), ["Infomaniak Network SA", "Genève", "droit suisse", "Coordonnées"], "legal.mentions");
  });

  it("la confidentialité couvre données, finalités, conservation, hébergement, audience et droits", () => {
    assert.equal(headings("legal.privacy").length, 9);
    assertAll(
      text("legal.privacy"),
      [
        "réserves", "formulaire de contact", "servent à", "gardées", "hébergés en Suisse",
        "sans cookie", "loi fédérale sur la protection des données", "corriger", "effacer", "Coordonnées",
      ],
      "legal.privacy",
    );
  });

  it("la confidentialité ne décrit aucun choix absent de CookieNotice (specs/07 §7.1)", () => {
    assert.doesNotMatch(text("legal.privacy"), /Ne pas me compter|bouton/i);
  });

  it("les CGV reprennent les règles publiques de la grille 2027", () => {
    assert.equal(headings("legal.cgv").length, 11);
    assertAll(
      text("legal.cgv"),
      [
        "se paient d'avance", "packs", "cartes", "accompagnements", "24 heures avant", "valable jusqu'à une date",
        "tarif de lancement reste acquis", "4 inscrits", "pluie forte", "orage", "assurances complémentaires",
        "contre-indication médicale", "francs suisses", "Aucune TVA", "droit suisse",
      ],
      "legal.cgv",
    );
    assert.doesNotMatch(text("legal.cgv"), /10 jours/);
  });
});
