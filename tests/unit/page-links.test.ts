import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { discoveryHref, initialTopic, mapEmbedUrl, publicPaths } from "@/components/site/page-links";
import type { Catalog, FamilyView, FormulaView } from "@/lib/catalog/types";

function formula(id: string, label: string, bookingMode: FormulaView["bookingMode"]): FormulaView {
  return {
    id,
    label,
    detail: "",
    launchPriceCents: null,
    fullPriceCents: null,
    installments: 1,
    unit: "",
    priceText: "Offert",
    bookingMode,
    durationMin: bookingMode === "SLOT" ? 20 : null,
    sortOrder: 0,
    visible: true,
  };
}

function family(slug: string, kind: FamilyView["kind"], formulas: FormulaView[]): FamilyView {
  return {
    id: slug,
    slug,
    kind,
    name: slug,
    tagline: "",
    accent: "dark",
    imageId: null,
    entryFormula: null,
    offers: [
      {
        id: `${slug}-offre`,
        slug: `${slug}-offre`,
        name: slug,
        format: "",
        includes: [],
        description: null,
        audience: "",
        tag: "",
        places: [],
        imageId: null,
        featuredFormula: formulas[0] ?? null,
        formulas,
        sortOrder: 0,
        visible: true,
      },
    ],
    sortOrder: 0,
    visible: true,
  };
}

const catalog = (families: FamilyView[]): Catalog => ({
  families,
  pricing: { today: "2027-01-10", launchUntil: "" },
});

describe("discoveryHref", () => {
  it("présélectionne la formule SLOT « Appel découverte »", () => {
    const c = catalog([
      family("sport", "FAMILY", [formula("f1", "Séance découverte", "SLOT")]),
      family("a-la-carte", "CARTE", [formula("f2", "Appel découverte", "SLOT")]),
    ]);
    assert.equal(discoveryHref(c), "/reservation?formule=f2");
  });

  it("sans formule d'appel en SLOT, mène à /reservation", () => {
    const c = catalog([family("a-la-carte", "CARTE", [formula("f2", "Appel découverte", "REQUEST")])]);
    assert.equal(discoveryHref(c), "/reservation");
  });
});

describe("mapEmbedUrl", () => {
  it("accepte seulement l'adresse d'intégration OpenStreetMap", () => {
    const ok = "https://www.openstreetmap.org/export/embed.html?bbox=6.6,46.5,6.7,46.6";
    assert.equal(mapEmbedUrl({ "contactPage.mapEmbedUrl": ` ${ok} ` }), ok);
    assert.equal(mapEmbedUrl({ "contactPage.mapEmbedUrl": "" }), null);
    assert.equal(mapEmbedUrl({ "contactPage.mapEmbedUrl": "https://maps.google.com/embed" }), null);
    assert.equal(mapEmbedUrl({ "contactPage.mapEmbedUrl": "http://www.openstreetmap.org/export/embed.html" }), null);
  });
});

describe("initialTopic", () => {
  const topics = ["Coaching sportif", "Bon cadeau", "Autre"];

  it("retrouve le libellé de la liste, sans tenir compte de la casse ni des accents", () => {
    assert.equal(initialTopic(topics, "Bon cadeau"), "Bon cadeau");
    assert.equal(initialTopic(topics, "bon CADEAU"), "Bon cadeau");
    assert.equal(initialTopic(topics, ["coaching sportif", "Autre"]), "Coaching sportif");
  });

  it("un sujet absent de la liste ne présélectionne rien", () => {
    assert.equal(initialTopic(topics, "Séance à l'unité"), "");
    assert.equal(initialTopic(topics, undefined), "");
  });
});

describe("publicPaths", () => {
  const c = catalog([family("sport", "FAMILY", []), family("a-la-carte", "CARTE", [])]);

  it("liste les pages fixes et les familles, sans la liste à la carte ni le blog masqué", () => {
    const paths = publicPaths(c, { enabled: false, slugs: ["article"] });
    assert.ok(paths.includes("/offres/sport"));
    assert.ok(paths.includes("/cgv"));
    assert.ok(!paths.includes("/offres/a-la-carte"));
    assert.ok(!paths.some((p) => p.startsWith("/blog")));
  });

  it("ajoute le blog et ses articles quand il est activé", () => {
    const paths = publicPaths(c, { enabled: true, slugs: ["article"] });
    assert.ok(paths.includes("/blog"));
    assert.ok(paths.includes("/blog/article"));
  });
});
