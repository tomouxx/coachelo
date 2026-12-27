import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  anchorTabs,
  bridgeFamily,
  discoveryHref,
  launchNote,
  pageTabs,
} from "@/components/site/offers-page/model";
import type { FamilyView, FormulaView, OfferView, PricingContext } from "@/lib/catalog/types";

function formula(id: string, over: Partial<FormulaView> = {}): FormulaView {
  return {
    id,
    label: id,
    detail: "",
    launchPriceCents: 10000,
    fullPriceCents: 10000,
    installments: 1,
    unit: "",
    priceText: "",
    bookingMode: "REQUEST",
    durationMin: null,
    sortOrder: 0,
    visible: true,
    ...over,
  };
}

function offer(slug: string, formulas: FormulaView[]): OfferView {
  return {
    id: slug,
    slug,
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
  };
}

function family(slug: string, kind: FamilyView["kind"], offers: OfferView[]): FamilyView {
  return {
    id: slug,
    slug,
    kind,
    name: slug.toUpperCase(),
    tagline: "",
    accent: "dark",
    imageId: null,
    entryFormula: null,
    offers,
    sortOrder: 0,
    visible: true,
  };
}

const launch: PricingContext = { today: "2027-02-01", launchUntil: "2027-04-30" };
const after: PricingContext = { today: "2027-05-01", launchUntil: "2027-04-30" };
const template = "Tarif de lancement jusqu'au {date}.";

const sport = family("sport", "FAMILY", [offer("salle", [formula("f1", { launchPriceCents: 18000, fullPriceCents: 22000 })])]);
const hybride = family("hybride", "FAMILY", [offer("equilibre", [formula("f2")])]);
const carte = family("a-la-carte", "CARTE", [
  offer("prestations", [
    formula("bon", { label: "Bon cadeau", bookingMode: "NONE" }),
    formula("appel", { label: "Appel découverte", bookingMode: "SLOT", launchPriceCents: null, fullPriceCents: null }),
  ]),
]);

describe("page Offres", () => {
  it("onglets d'ancre : familles puis À la carte", () => {
    assert.deepEqual(anchorTabs([sport, hybride, carte], "À la carte"), [
      { href: "#sport", label: "SPORT" },
      { href: "#hybride", label: "HYBRIDE" },
      { href: "#a-la-carte", label: "À la carte" },
    ]);
    assert.equal(anchorTabs([sport], "À la carte").length, 1);
  });

  it("onglets de page : familles seules, sans À la carte", () => {
    assert.deepEqual(pageTabs([sport, carte, hybride]).map((t) => t.href), ["/offres/sport", "/offres/hybride"]);
  });

  it("appel découverte présélectionné, réservation simple sans lui", () => {
    assert.equal(discoveryHref([sport, carte]), "/reservation?formule=appel");
    assert.equal(discoveryHref([sport, hybride]), "/reservation");
  });

  it("note de lancement : date en toutes lettres, seulement avec un prix barré", () => {
    assert.equal(launchNote(template, sport, launch), "Tarif de lancement jusqu'au 30 avril 2027.");
    assert.equal(launchNote(template, sport, after), null);
    assert.equal(launchNote(template, hybride, launch), null);
    assert.equal(launchNote("  ", sport, launch), null);
  });

  it("passerelle vers Hybride, absente sur Hybride", () => {
    assert.equal(bridgeFamily(sport, [sport, hybride])?.slug, "hybride");
    assert.equal(bridgeFamily(hybride, [sport, hybride]), null);
    assert.equal(bridgeFamily(sport, [sport]), null);
  });
});
