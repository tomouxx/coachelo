import { PriceInvalid } from "@/lib/http/errors";
import type { FamilyView, PriceTier, PricingContext } from "./types";

// Tarif en vigueur et écriture des prix (specs/03 §4 et §5). Aucun accès à la
// base, aucun import de React, aucun objet Date : les jours sont comparés en
// chaînes YYYY-MM-DD.

export interface PriceInput {
  launchPriceCents: number | null;
  fullPriceCents: number | null;
  installments: number;
  unit: string;
  priceText: string;
}

export interface DisplayPrice {
  tier: PriceTier;
  amountCents: number | null; // montant d'une échéance
  totalCents: number | null; // amountCents × installments
  text: string;
  unit: string;
  strikeText: string | null; // tarif plein barré, période de lancement seulement
  launchUntil: string | null; // renseigné quand strikeText l'est
}

/** Erreur interne (500 par `handle`, specs/03 §6). */
export class InvalidAmount extends Error {
  constructor(value: unknown) {
    super(`Montant invalide : ${String(value)}`);
    this.name = "InvalidAmount";
  }
}

const NBSP = "\u00A0";
const THIN_NBSP = "\u202F";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isLaunchPeriod(ctx: PricingContext): boolean {
  if (!DAY_RE.test(ctx.launchUntil)) return false;
  return ctx.today <= ctx.launchUntil;
}

/** « 1 200 CHF », « 22.50 CHF » : U+202F entre les milliers, U+00A0 avant CHF. */
export function formatPrice(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0) throw new InvalidAmount(cents);
  const francs = Math.trunc(cents / 100);
  const rest = cents % 100;
  const grouped = String(francs).replace(/\B(?=(\d{3})+$)/g, THIN_NBSP);
  const amount = rest === 0 ? grouped : `${grouped}.${String(rest).padStart(2, "0")}`;
  return `${amount}${NBSP}CHF`;
}

function writeAmount(cents: number, n: number): string {
  return n > 1 ? `${n}${NBSP}×${NBSP}${formatPrice(cents)}` : formatPrice(cents);
}

export function currentPrice(f: PriceInput, ctx: PricingContext): DisplayPrice {
  const launch = f.launchPriceCents ?? f.fullPriceCents;
  const full = f.fullPriceCents ?? f.launchPriceCents;
  if (launch === null || full === null) {
    return {
      tier: "NONE",
      amountCents: null,
      totalCents: null,
      text: f.priceText.trim() || "Sur demande",
      unit: "",
      strikeText: null,
      launchUntil: null,
    };
  }
  const inLaunch = isLaunchPeriod(ctx);
  const amount = inLaunch ? launch : full;
  const tier: PriceTier = inLaunch ? "LAUNCH" : "FULL";
  const n = Math.max(1, f.installments);
  const totalCents = amount * n;
  if (amount === 0) {
    return {
      tier,
      amountCents: 0,
      totalCents,
      text: f.priceText.trim() || "Offert",
      unit: "",
      strikeText: null,
      launchUntil: null,
    };
  }
  const strikeText = inLaunch && launch < full ? writeAmount(full, n) : null;
  return {
    tier,
    amountCents: amount,
    totalCents,
    text: writeAmount(amount, n),
    unit: f.unit,
    strikeText,
    launchUntil: strikeText ? ctx.launchUntil : null,
  };
}

/** Mention « dès … » d'une famille, ou `null` (specs/03 §5). Jamais de prix barré. */
export function entryPriceLabel(family: FamilyView, ctx: PricingContext): string | null {
  if (!family.entryFormula) return null;
  const p = currentPrice(family.entryFormula, ctx);
  if (!p.amountCents) return null;
  return p.unit ? `dès ${p.text} ${p.unit}` : `dès ${p.text}`;
}

const PRICE_INPUT_RE = /^\d{1,6}(\.\d{1,2})?$/;
const MAX_PRICE_CENTS = 10_000_000;

/**
 * Saisie d'un prix en francs (specs/05 §4.3). "" donne null. "1200", "1 200",
 * "1'200", "1200.50", "1200,5", "1200 CHF" donnent des centimes. Tout autre
 * texte, un montant négatif ou supérieur à 100 000 CHF : PriceInvalid.
 */
export function parsePriceInput(text: string): number | null {
  const compact = text.replace(/[\s\u00A0\u202F'\u2019]/g, "").replace(/chf$/i, "");
  if (compact === "") return null;
  const decimal = compact.replace(",", ".");
  if (!PRICE_INPUT_RE.test(decimal)) throw new PriceInvalid();
  const cents = Math.round(Number(decimal) * 100);
  if (cents > MAX_PRICE_CENTS) throw new PriceInvalid();
  return cents;
}
