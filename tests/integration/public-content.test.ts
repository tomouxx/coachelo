import { strict as assert } from "node:assert";
import { before, describe, it } from "node:test";
import { createElement, type ReactNode } from "react";
import { prerender } from "react-dom/static";
import PublicLayout from "@/app/(public)/layout";
import CgvPage from "@/app/(public)/cgv/page";
import PrivacyPage from "@/app/(public)/confidentialite/page";
import LegalNoticePage from "@/app/(public)/mentions-legales/page";
import OffersPage from "@/app/(public)/offres/page";
import HomePage from "@/app/(public)/page";
import { PHOTOS } from "@/components/site/photos";
import { SiteImage } from "@/components/site/SiteImage";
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

const legalPages: Array<[string, () => Promise<ReactNode>]> = [
  ["cgv", CgvPage],
  ["confidentialite", PrivacyPage],
  ["mentions-legales", LegalNoticePage],
];

/** Niveaux des titres de `<main>`, dans l'ordre du document. */
function headingLevels(html: string): number[] {
  const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
  return [...main.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
}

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

    for (const [name, page] of [...pages, ...legalPages]) rendered.set(name, await renderPage(page));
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

  for (const [name] of legalPages) {
    it(`la page ${name} a un seul <h1> et des titres sans saut de niveau`, () => {
      const levels = headingLevels(rendered.get(name) ?? "");
      assert.equal(levels.filter((l) => l === 1).length, 1, levels.join(" "));
      assert.equal(levels[0], 1, levels.join(" "));
      assert.ok(levels.length > 1, "le texte légal a des titres");
      for (let i = 1; i < levels.length; i++) {
        assert.ok(levels[i] <= levels[i - 1] + 1, `saut de niveau : ${levels.join(" ")}`);
      }
    });

    it(`la page ${name} ne renvoie à aucun texte à rédiger ni à un mot retiré`, () => {
      const html = (rendered.get(name) ?? "").toLowerCase();
      assert.equal(html.includes("à rédiger"), false);
      for (const word of RETIRED) assert.equal(html.includes(word.toLowerCase()), false, `« ${word} » trouvé`);
    });
  }

  for (const name of ["mentions-legales", "confidentialite"]) {
    it(`la page ${name} affiche l'éditrice et son e-mail depuis les réglages`, () => {
      const html = rendered.get(name) ?? "";
      assert.ok(html.includes("Coordonnées"));
      assert.ok(html.includes("Élodie Duhayon"), "brand.name absent");
      assert.ok(html.includes('href="mailto:contact@coachelo.ch"'), "contact.email absent");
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

  it("l'accueil affiche les photos de départ, chacune une seule fois", () => {
    const html = rendered.get("accueil") ?? "";
    assert.ok(html.includes("/photos/"));
    for (const slot of ["hero", "place-gym", "place-outdoor", "place-online", "nutrition", "portrait", "cta"] as const) {
      const count = html.split(`src="${PHOTOS[slot].src}"`).length - 1;
      assert.equal(count, 1, `${slot} : ${count}`);
    }
    assert.ok(html.includes(`alt="${PHOTOS["place-gym"].alt}"`), "texte alternatif d'un lieu");
  });

  it("sans photo téléversée, les blocs de famille de la page Offres restent en couleur unie", () => {
    const html = rendered.get("offres") ?? "";
    for (const slot of ["family-sport", "family-nutrition", "family-hybride"] as const) {
      assert.equal(html.includes(PHOTOS[slot].src), false, slot);
    }
  });

  it("une image téléversée reste prioritaire sur la photo de départ", async () => {
    const media = await prisma.mediaFile.create({
      data: { storedName: "recette.jpg", mime: "image/jpeg", size: 10, width: 40, height: 30, alt: "Image téléversée", createdBy: "recette" },
    });
    const render = async (mediaId: string | null) => {
      const { prelude } = await prerender(await SiteImage({ mediaId, fallback: "scene-dark", photo: "hero" }));
      return new Response(prelude).text();
    };
    const uploaded = await render(media.id);
    assert.ok(uploaded.includes(`src="/media/${media.id}"`), uploaded);
    assert.equal(uploaded.includes("/photos/"), false);
    assert.ok((await render(null)).includes(`src="${PHOTOS.hero.src}"`));
  });

  it("la formule masquée est absente du catalogue public", async () => {
    const catalog = await getCatalog();
    const labels = catalog.families.flatMap((f) =>
      f.offers.flatMap((o) => o.formulas.map((formula) => formula.label)),
    );
    assert.equal(labels.includes(HIDDEN_FORMULA), false);
  });
});
