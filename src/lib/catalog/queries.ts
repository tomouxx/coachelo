import type { Formula, Offer, OfferFamily, Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { parseRichText, type RichDoc } from "@/lib/richtext/schema";
import { getSettings } from "@/lib/settings/store";
import { todayInZurich } from "@/lib/time/zurich";
import {
  bookingModeSchema,
  familyAccentSchema,
  familyKindSchema,
  PLACES,
  type BookableFormula,
  type Catalog,
  type FamilyView,
  type FormulaView,
  type OfferView,
  type Place,
  type PricingContext,
} from "./types";

// Lecture du catalogue (specs/03 §2). Le filtrage des éléments masqués se fait
// ici, une seule fois : un composant public n'a jamais à tester `visible`.

export type CatalogScope = "public" | "admin";

const ORDER: { sortOrder?: "asc"; createdAt?: "asc" }[] = [{ sortOrder: "asc" }, { createdAt: "asc" }];

const FAMILY_INCLUDE = {
  offers: {
    orderBy: ORDER,
    include: { formulas: { orderBy: ORDER } },
  },
} satisfies Prisma.OfferFamilyInclude;

type FamilyRow = OfferFamily & { offers: (Offer & { formulas: Formula[] })[] };

/** Copie champ par champ : `adminNote` n'existe dans la vue qu'en portée admin. */
function toFormulaView(f: Formula, scope: CatalogScope): FormulaView {
  const view: FormulaView = {
    id: f.id,
    label: f.label,
    detail: f.detail,
    launchPriceCents: f.launchPriceCents,
    fullPriceCents: f.fullPriceCents,
    installments: f.installments,
    unit: f.unit,
    priceText: f.priceText,
    bookingMode: bookingModeSchema.catch("REQUEST").parse(f.bookingMode),
    durationMin: f.durationMin,
    sortOrder: f.sortOrder,
    visible: f.visible,
  };
  if (scope === "admin") view.adminNote = f.adminNote;
  return view;
}

/** Lignes non vides, sans espaces de bord. */
export function splitIncludes(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** Valeurs connues de `Place`, dans l'ordre GYM, OUTDOOR, ONLINE. */
export function splitPlaces(raw: string): Place[] {
  const values = new Set(raw.split(",").map((p) => p.trim()));
  return PLACES.filter((p) => values.has(p));
}

function parseDescription(raw: string | null): RichDoc | null {
  if (!raw) return null;
  try {
    return parseRichText(raw);
  } catch {
    return null;
  }
}

function toOfferView(o: Offer & { formulas: Formula[] }, scope: CatalogScope): OfferView {
  const formulas = o.formulas
    .filter((f) => scope === "admin" || f.visible)
    .map((f) => toFormulaView(f, scope));
  return {
    id: o.id,
    slug: o.slug,
    name: o.name,
    format: o.format,
    includes: splitIncludes(o.includes),
    description: parseDescription(o.description),
    audience: o.audience,
    tag: o.tag,
    places: splitPlaces(o.places),
    imageId: o.imageId,
    featuredFormula: formulas.find((f) => f.id === o.featuredFormulaId) ?? formulas[0] ?? null,
    formulas,
    sortOrder: o.sortOrder,
    visible: o.visible,
  };
}

/** Vue d'une famille, ou `null` si la portée publique la retire. */
function toFamilyView(row: FamilyRow, scope: CatalogScope): FamilyView | null {
  if (scope === "public" && !row.visible) return null;
  const offers = row.offers
    .filter((o) => scope === "admin" || o.visible)
    .map((o) => toOfferView(o, scope))
    .filter((o) => scope === "admin" || o.formulas.length > 0);
  if (scope === "public" && offers.length === 0) return null;
  const entryFormula =
    offers.flatMap((o) => o.formulas).find((f) => f.id === row.entryFormulaId) ?? null;
  return {
    id: row.id,
    slug: row.slug,
    kind: familyKindSchema.catch("FAMILY").parse(row.kind),
    name: row.name,
    tagline: row.tagline,
    accent: familyAccentSchema.catch("dark").parse(row.accent),
    imageId: row.imageId,
    entryFormula,
    offers,
    sortOrder: row.sortOrder,
    visible: row.visible,
  };
}

export const getPricingContext = async (now: Date = new Date()): Promise<PricingContext> => {
  const settings = await getSettings();
  return { today: todayInZurich(now), launchUntil: settings["pricing.launchUntil"] ?? "" };
};

export const getCatalog = cache(async (scope: CatalogScope = "public"): Promise<Catalog> => {
  const rows = await prisma.offerFamily.findMany({ orderBy: ORDER, include: FAMILY_INCLUDE });
  const families = rows
    .map((row) => toFamilyView(row, scope))
    .filter((f): f is FamilyView => f !== null);
  return { families, pricing: await getPricingContext() };
});

export const getFamilyBySlug = cache(
  async (slug: string, scope: CatalogScope = "public"): Promise<FamilyView | null> => {
    const row = await prisma.offerFamily.findUnique({ where: { slug }, include: FAMILY_INCLUDE });
    return row ? toFamilyView(row, scope) : null;
  },
);

/** Formule réservable côté public. Ne juge pas `bookingMode` (specs/04 §4.5). */
export const getFormulaForBooking = cache(async (id: string): Promise<BookableFormula | null> => {
  const row = await prisma.formula.findUnique({
    where: { id },
    include: { offer: { include: { family: true } } },
  });
  if (!row || !row.visible || !row.offer.visible || !row.offer.family.visible) return null;
  const { offer } = row;
  const { family } = offer;
  return {
    formula: toFormulaView(row, "public"),
    offer: { id: offer.id, slug: offer.slug, name: offer.name, places: splitPlaces(offer.places) },
    family: {
      id: family.id,
      slug: family.slug,
      name: family.name,
      kind: familyKindSchema.catch("FAMILY").parse(family.kind),
    },
  };
});
