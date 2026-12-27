import { strict as assert } from "node:assert";
import { before, describe, it } from "node:test";
import { createElement, type ReactNode } from "react";
import { prerender } from "react-dom/static";
import PublicLayout from "@/app/(public)/layout";
import OffersPage from "@/app/(public)/offres/page";
import HomePage from "@/app/(public)/page";
import { getCatalog } from "@/lib/catalog/queries";
import { setSettings } from "@/lib/settings/store";
import { prisma, resetDb } from "../helpers/db";
import { runSeedScript, SEED_ADMIN } from "../helpers/seed";

// Rendu public sans mots retirés (specs/08 §4) : la page d'accueil et la page
// Offres sont rendues en chaîne, gabarit compris, sur le catalogue 2027.

const RETIRED = ["Personal Trainer", "domicile", "unsplash", "+41 00 000"];

const HIDDEN_FORMULA = "Formule masquée de recette";
const HIDDEN_QUOTE = "Témoignage non publié de recette";

/**
 * Appelle la fonction de page puis rend l'arbre en HTML. `renderToString`
 * ne sait pas attendre les composants serveur asynchrones imbriqués
 * (`SiteImage`, `Header`) : `prerender` les attend tous.
 */
async function renderPage(page: () => Promise<ReactNode>): Promise<string> {
  const { prelude } = await prerender(createElement(PublicLayout, null, await page()));
  return new Response(prelude).text();
}

const pages: Array<[string, () => Promise<ReactNode>]> = [
  ["accueil", HomePage],
  ["offres", OffersPage],
];

describe("rendu public sans mots retirés", () => {
  const rendered = new Map<string, string>();

  before(async () => {
    await resetDb();
    const seed = runSeedScript(SEED_ADMIN);
    assert.equal(seed.code, 0, seed.stderr);

    const offer = await prisma.offer.findFirstOrThrow({ where: { visible: true } });
    await prisma.formula.create({
      data: {
        offerId: offer.id,
        label: HIDDEN_FORMULA,
        launchPriceCents: 9900,
        fullPriceCents: 9900,
        bookingMode: "REQUEST",
        visible: false,
      },
    });
    await prisma.testimonial.create({
      data: { name: "Léa", program: "Sport", quote: HIDDEN_QUOTE, published: false },
    });
    await setSettings({ "feature.blog": "false" }, "recette");

    for (const [name, page] of pages) rendered.set(name, await renderPage(page));
  });

  for (const [name] of pages) {
    it(`la page ${name} se rend dans le gabarit`, () => {
      const html = rendered.get(name) ?? "";
      assert.ok(html.includes("<main"), "le gabarit est rendu");
      assert.ok(html.length > 2000, "la page a un contenu");
    });

    it(`la page ${name} ne contient aucun mot retiré`, () => {
      const html = (rendered.get(name) ?? "").toLowerCase();
      for (const word of RETIRED) {
        assert.equal(html.includes(word.toLowerCase()), false, `« ${word} » trouvé sur ${name}`);
      }
    });

    it(`la page ${name} n'affiche ni contenu masqué ni lien vers le blog`, () => {
      const html = rendered.get(name) ?? "";
      assert.equal(html.includes(HIDDEN_FORMULA), false, "formule masquée affichée");
      assert.equal(html.includes(HIDDEN_QUOTE), false, "témoignage non publié affiché");
      assert.equal(html.includes('href="/blog'), false, "lien vers le blog affiché");
    });
  }

  it("l'accueil contient « Coach sportive »", () => {
    assert.ok((rendered.get("accueil") ?? "").includes("Coach sportive"));
  });

  it("le bouton d'appel découverte de l'accueil mène à la réservation présélectionnée", () => {
    const html = rendered.get("accueil") ?? "";
    const href = html.match(/<a[^>]*href="([^"]*)"[^>]*>Appel découverte offert/)?.[1];
    assert.match(href ?? "", /^\/reservation\?formule=/);
  });

  it("la formule masquée est absente du catalogue public", async () => {
    const catalog = await getCatalog();
    const labels = catalog.families.flatMap((f) =>
      f.offers.flatMap((o) => o.formulas.map((formula) => formula.label)),
    );
    assert.equal(labels.includes(HIDDEN_FORMULA), false);
  });
});
