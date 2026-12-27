import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  currentPrice,
  entryPriceLabel,
  formatPrice,
  InvalidAmount,
  isLaunchPeriod,
  type PriceInput,
} from "@/lib/catalog/pricing";
import type { FamilyView, FormulaView, PricingContext } from "@/lib/catalog/types";

// Cas chiffrés de specs/03 §4.4. U+202F entre les milliers, U+00A0 avant CHF
// et autour de ×.

const ctx = (today: string, launchUntil = "2027-04-30"): PricingContext => ({ today, launchUntil });

const price = (
  launchPriceCents: number | null,
  fullPriceCents: number | null,
  over: Partial<PriceInput> = {},
): PriceInput => ({ launchPriceCents, fullPriceCents, installments: 1, unit: "", priceText: "", ...over });

describe("formatPrice", () => {
  it("écrit les montants avec les espaces de specs/03 §4.3", () => {
    assert.equal(formatPrice(120000), "1\u202F200\u00A0CHF");
    assert.equal(formatPrice(2800), "28\u00A0CHF");
    assert.equal(formatPrice(2250), "22.50\u00A0CHF");
    assert.equal(formatPrice(1234567800), "12\u202F345\u202F678\u00A0CHF");
    assert.equal(formatPrice(0), "0\u00A0CHF");
    assert.equal(formatPrice(105), "1.05\u00A0CHF");
  });

  it("une espace ordinaire ne passe pas", () => {
    assert.notEqual(formatPrice(120000), "1 200 CHF");
  });

  it("refuse un montant non entier ou négatif", () => {
    assert.throws(() => formatPrice(12.5), InvalidAmount);
    assert.throws(() => formatPrice(-100), (err) => {
      assert.ok(err instanceof InvalidAmount);
      assert.equal(err.message, "Montant invalide : -100");
      return true;
    });
    assert.throws(() => formatPrice(Number.NaN), InvalidAmount);
  });
});

describe("isLaunchPeriod", () => {
  it("inclut la date limite et exclut le lendemain", () => {
    assert.equal(isLaunchPeriod(ctx("2027-04-30")), true);
    assert.equal(isLaunchPeriod(ctx("2027-05-01")), false);
    assert.equal(isLaunchPeriod(ctx("2026-12-28")), true);
  });

  it("une date limite mal formée ou vide ferme la période", () => {
    assert.equal(isLaunchPeriod(ctx("2027-02-01", "")), false);
    assert.equal(isLaunchPeriod(ctx("2027-02-01", "30.04.2027")), false);
  });
});

describe("currentPrice", () => {
  it("le jour de la date limite : tarif de lancement, plein barré", () => {
    assert.deepEqual(currentPrice(price(18000, 22000, { unit: "par mois" }), ctx("2027-04-30")), {
      tier: "LAUNCH",
      amountCents: 18000,
      totalCents: 18000,
      text: "180\u00A0CHF",
      unit: "par mois",
      strikeText: "220\u00A0CHF",
      launchUntil: "2027-04-30",
    });
  });

  it("le lendemain : tarif plein sans prix barré", () => {
    const p = currentPrice(price(18000, 22000), ctx("2027-05-01"));
    assert.equal(p.tier, "FULL");
    assert.equal(p.text, "220\u00A0CHF");
    assert.equal(p.strikeText, null);
    assert.equal(p.launchUntil, null);
  });

  it("tarifs identiques : ni prix barré ni date", () => {
    const p = currentPrice(price(120000, 120000), ctx("2027-01-10"));
    assert.equal(p.tier, "LAUNCH");
    assert.equal(p.text, "1\u202F200\u00A0CHF");
    assert.equal(p.strikeText, null);
    assert.equal(p.launchUntil, null);
  });

  it("échéances multiples : montant par échéance et total", () => {
    const p = currentPrice(price(17500, 21000, { installments: 3 }), ctx("2027-02-01"));
    assert.equal(p.text, "3\u00A0×\u00A0175\u00A0CHF");
    assert.equal(p.strikeText, "3\u00A0×\u00A0210\u00A0CHF");
    assert.equal(p.amountCents, 17500);
    assert.equal(p.totalCents, 52500);
  });

  it("deux tarifs nuls : priceText ou « Sur demande »", () => {
    const offered = currentPrice(price(null, null, { priceText: "Offerte", unit: "la séance" }), ctx("2027-02-01"));
    assert.deepEqual(offered, {
      tier: "NONE",
      amountCents: null,
      totalCents: null,
      text: "Offerte",
      unit: "",
      strikeText: null,
      launchUntil: null,
    });
    assert.equal(currentPrice(price(null, null), ctx("2027-02-01")).text, "Sur demande");
    assert.equal(currentPrice(price(null, null, { priceText: "   " }), ctx("2027-02-01")).text, "Sur demande");
  });

  it("un seul tarif : il vaut pour les deux", () => {
    const p = currentPrice(price(null, 15000), ctx("2027-02-01"));
    assert.equal(p.tier, "LAUNCH");
    assert.equal(p.text, "150\u00A0CHF");
    assert.equal(p.strikeText, null);
    assert.equal(currentPrice(price(15000, null), ctx("2027-06-01")).text, "150\u00A0CHF");
  });

  it("saisie inversée : jamais de prix barré inférieur", () => {
    const p = currentPrice(price(22000, 18000), ctx("2027-02-01"));
    assert.equal(p.tier, "LAUNCH");
    assert.equal(p.text, "220\u00A0CHF");
    assert.equal(p.strikeText, null);
  });

  it("date limite vide : tarif plein", () => {
    const p = currentPrice(price(18000, 22000), ctx("2027-02-01", ""));
    assert.equal(p.tier, "FULL");
    assert.equal(p.text, "220\u00A0CHF");
  });

  it("montant nul : priceText ou « Offert »", () => {
    const p = currentPrice(price(0, 0), ctx("2027-02-01"));
    assert.equal(p.text, "Offert");
    assert.equal(p.amountCents, 0);
    assert.equal(p.totalCents, 0);
    assert.equal(p.strikeText, null);
    assert.equal(currentPrice(price(0, 5000, { priceText: "Offerte" }), ctx("2027-02-01")).text, "Offerte");
  });
});

describe("entryPriceLabel", () => {
  const formula = (over: Partial<FormulaView>): FormulaView => ({
    id: "f",
    label: "Formule",
    detail: "",
    launchPriceCents: null,
    fullPriceCents: null,
    installments: 1,
    unit: "",
    priceText: "",
    bookingMode: "REQUEST",
    durationMin: null,
    sortOrder: 0,
    visible: true,
    ...over,
  });
  const family = (entryFormula: FormulaView | null): FamilyView => ({
    id: "fam",
    slug: "sport",
    kind: "FAMILY",
    name: "Sport",
    tagline: "",
    accent: "dark",
    imageId: null,
    entryFormula,
    offers: [],
    sortOrder: 0,
    visible: true,
  });

  it("formule nulle : aucune mention", () => {
    assert.equal(entryPriceLabel(family(null), ctx("2027-02-01")), null);
  });

  it("formule offerte : aucune mention", () => {
    assert.equal(entryPriceLabel(family(formula({ priceText: "Offerte" })), ctx("2027-02-01")), null);
    assert.equal(entryPriceLabel(family(formula({ launchPriceCents: 0, fullPriceCents: 0 })), ctx("2027-02-01")), null);
  });

  it("« dès 28\u00A0CHF la séance », puis 30\u00A0CHF après le lancement", () => {
    const f = family(formula({ launchPriceCents: 2800, fullPriceCents: 3000, unit: "la séance" }));
    assert.equal(entryPriceLabel(f, ctx("2027-02-01")), "dès 28\u00A0CHF la séance");
    assert.equal(entryPriceLabel(f, ctx("2027-05-01")), "dès 30\u00A0CHF la séance");
  });

  it("« dès 3\u00A0×\u00A0175\u00A0CHF »", () => {
    const f = family(formula({ launchPriceCents: 17500, fullPriceCents: 21000, installments: 3 }));
    assert.equal(entryPriceLabel(f, ctx("2027-02-01")), "dès 3\u00A0×\u00A0175\u00A0CHF");
  });
});
