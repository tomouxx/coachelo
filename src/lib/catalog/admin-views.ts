import type { Formula, Offer, OfferFamily, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { splitIncludes, splitPlaces } from "./queries";
import {
  bookingModeSchema,
  familyAccentSchema,
  familyKindSchema,
  type BookingMode,
  type FamilyAccent,
  type FamilyKind,
  type Place,
} from "./types";

// Vues du catalogue pour le back-office : éléments masqués, notes internes et
// valeurs brutes à modifier (specs/05 §3 et §4).

type Db = Prisma.TransactionClient;

export interface AdminFormula {
  id: string;
  offerId: string;
  label: string;
  detail: string;
  launchPriceCents: number | null;
  fullPriceCents: number | null;
  installments: number;
  unit: string;
  priceText: string;
  bookingMode: BookingMode;
  durationMin: number | null;
  adminNote: string;
  sortOrder: number;
  visible: boolean;
  updatedAt: string;
}

export interface AdminOffer {
  id: string;
  familyId: string;
  slug: string;
  name: string;
  format: string;
  includes: string[];
  description: string; // document de texte riche en JSON, ou ""
  audience: string;
  tag: string;
  places: Place[];
  imageId: string | null;
  featuredFormulaId: string | null;
  sortOrder: number;
  visible: boolean;
  formulas: AdminFormula[];
}

export interface AdminFamilyFields {
  id: string;
  slug: string;
  kind: FamilyKind;
  name: string;
  tagline: string;
  accent: FamilyAccent;
  imageId: string | null;
  entryFormulaId: string | null;
  sortOrder: number;
  visible: boolean;
}

export interface AdminFamily extends AdminFamilyFields {
  offers: AdminOffer[];
}

const ORDER: { sortOrder?: "asc"; createdAt?: "asc" }[] = [{ sortOrder: "asc" }, { createdAt: "asc" }];

export function toAdminFormula(f: Formula): AdminFormula {
  return {
    id: f.id,
    offerId: f.offerId,
    label: f.label,
    detail: f.detail,
    launchPriceCents: f.launchPriceCents,
    fullPriceCents: f.fullPriceCents,
    installments: f.installments,
    unit: f.unit,
    priceText: f.priceText,
    bookingMode: bookingModeSchema.catch("REQUEST").parse(f.bookingMode),
    durationMin: f.durationMin,
    adminNote: f.adminNote,
    sortOrder: f.sortOrder,
    visible: f.visible,
    updatedAt: f.updatedAt.toISOString(),
  };
}

export function toAdminOffer(o: Offer & { formulas: Formula[] }): AdminOffer {
  return {
    id: o.id,
    familyId: o.familyId,
    slug: o.slug,
    name: o.name,
    format: o.format,
    includes: splitIncludes(o.includes),
    description: o.description ?? "",
    audience: o.audience,
    tag: o.tag,
    places: splitPlaces(o.places),
    imageId: o.imageId,
    featuredFormulaId: o.featuredFormulaId,
    sortOrder: o.sortOrder,
    visible: o.visible,
    formulas: o.formulas.map(toAdminFormula),
  };
}

export function toAdminFamilyFields(f: OfferFamily): AdminFamilyFields {
  return {
    id: f.id,
    slug: f.slug,
    kind: familyKindSchema.catch("FAMILY").parse(f.kind),
    name: f.name,
    tagline: f.tagline,
    accent: familyAccentSchema.catch("dark").parse(f.accent),
    imageId: f.imageId,
    entryFormulaId: f.entryFormulaId,
    sortOrder: f.sortOrder,
    visible: f.visible,
  };
}

/** Tout le catalogue, éléments masqués et notes internes compris. */
export async function getAdminCatalog(): Promise<AdminFamily[]> {
  const rows = await prisma.offerFamily.findMany({
    orderBy: ORDER,
    include: { offers: { orderBy: ORDER, include: { formulas: { orderBy: ORDER } } } },
  });
  return rows.map((row) => ({ ...toAdminFamilyFields(row), offers: row.offers.map(toAdminOffer) }));
}

export async function loadOffer(id: string, db: Db = prisma): Promise<AdminOffer> {
  const row = await db.offer.findUnique({ where: { id }, include: { formulas: { orderBy: ORDER } } });
  if (!row) throw new NotFound();
  return toAdminOffer(row);
}
