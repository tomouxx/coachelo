import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { faqItems, familyCards, showTestimonials, steps } from "@/components/site/home/content";
import { FaqScene } from "@/components/site/home/FaqScene";
import { StepsScene } from "@/components/site/home/StepsScene";
import { TestimonialsScene } from "@/components/site/home/TestimonialsScene";
import type { Catalog, FamilyView, FormulaView } from "@/lib/catalog/types";
import { REGISTRY } from "@/lib/settings/registry";

const defaults = Object.fromEntries(REGISTRY.map((d) => [d.key, d.default]));

function formula(id: string, launch: number | null, full: number | null, unit = ""): FormulaView {
  return {
    id, label: id, detail: "", launchPriceCents: launch, fullPriceCents: full, installments: 1, unit,
    priceText: "", bookingMode: "SLOT", durationMin: 60, sortOrder: 0, visible: true,
  };
}

function family(slug: string, kind: FamilyView["kind"], entry: FormulaView | null, offers = 1): FamilyView {
  const offer = {
    id: `${slug}-o`, slug: `${slug}-o`, name: "Offre", format: "", includes: [], description: null, audience: "",
    tag: "", places: [], imageId: null, featuredFormula: entry, formulas: entry ? [entry] : [], sortOrder: 0, visible: true,
  };
  return {
    id: slug, slug, kind, name: slug, tagline: `Accroche ${slug}`, accent: "dark", imageId: null, entryFormula: entry,
    offers: Array.from({ length: offers }, (_, i) => ({ ...offer, id: `${offer.id}${i}` })), sortOrder: 0, visible: true,
  };
}

const catalog: Catalog = {
  pricing: { today: "2027-01-10", launchUntil: "2027-04-30" },
  families: [
    family("sport", "FAMILY", formula("seance", 2800, 3000, "la séance"), 3),
    family("nutrition", "FAMILY", formula("offerte", 0, 0)),
    family("a-la-carte", "CARTE", formula("carte", 5000, 5000)),
  ],
};

describe("accueil, cartes de famille", () => {
  it("garde les familles FAMILY dans l'ordre, sans la carte", () => {
    assert.deepEqual(familyCards(catalog).map((c) => c.slug), ["sport", "nutrition"]);
  });

  it("prix d'appel « dès … » sans prix barré, aucun pour un montant nul", () => {
    const [sport, nutrition] = familyCards(catalog);
    assert.equal(sport.entryPrice?.replace(/\s/g, " "), "dès 28 CHF la séance");
    assert.equal(sport.offerCount, "3 offres");
    assert.equal(nutrition.entryPrice, null);
    assert.equal(nutrition.offerCount, "1 offre");
  });
});

describe("accueil, réglages", () => {
  it("lit les quatre questions par défaut, et rien d'une valeur illisible", () => {
    assert.equal(faqItems(defaults).length, 4);
    assert.deepEqual(faqItems({ ...defaults, "home.faq.items": "pas du json" }), []);
  });

  it("lit les étapes numérotées des réglages", () => {
    assert.deepEqual(steps(defaults, "home.nutrition", 3).map((st) => st.title), ["Bilan", "Plan", "Suivi"]);
  });

  it("n'affiche les témoignages qu'avec la rubrique active et au moins un témoignage", () => {
    const t = [{ id: "t1", name: "Camille", program: "", quote: "Merci" }];
    assert.equal(showTestimonials(defaults, t), true);
    assert.equal(showTestimonials(defaults, []), false);
    assert.equal(showTestimonials({ ...defaults, "feature.testimonials": "false" }, t), false);
  });
});

describe("accueil, scènes", () => {
  it("la FAQ repose sur <details> et ouvre par un <h2>", () => {
    const html = renderToStaticMarkup(createElement(FaqScene, { title: "Questions", items: faqItems(defaults) }));
    assert.ok(html.includes('id="faq"'));
    assert.equal(html.match(/<details/g)?.length, 4);
    assert.ok(/^<section[^>]*><div[^>]*><h2/.test(html));
  });

  it("le filet des étapes ne porte aucun transform sans mouvement", () => {
    const html = renderToStaticMarkup(createElement(StepsScene, { s: defaults }));
    assert.equal(html.match(/<li>/g)?.length, 4);
    assert.ok(html.includes("Appel découverte"));
    assert.ok(!html.includes("transform:"));
    assert.ok(!html.includes("width:"));
  });

  it("une citation par témoignage, en <h2> italique", () => {
    const items = [
      { id: "a", name: "Camille", program: "Coaching sportif", quote: "Je bouge sans douleur." },
      { id: "b", name: "Laura", program: "", quote: "Enfin serein." },
    ];
    const html = renderToStaticMarkup(createElement(TestimonialsScene, { eyebrow: "Témoignages", items }));
    assert.equal(html.match(/<h2 class="[^"]*italic/g)?.length, 2);
    assert.ok(html.includes("Camille · Coaching sportif"));
    assert.ok(html.includes(">Laura<"));
  });

});
