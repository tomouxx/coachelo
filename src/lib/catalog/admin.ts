import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { CatalogItemInUse, NotFound, PriceInvalid, ValidationFailed } from "@/lib/http/errors";
import { normalizeRichText } from "@/lib/richtext/schema";
import {
  loadOffer,
  toAdminFamilyFields,
  toAdminFormula,
  type AdminFamilyFields,
  type AdminFormula,
  type AdminOffer,
} from "./admin-views";
import { bookingModeSchema, familyAccentSchema, PLACES, placeSchema } from "./types";

// Écriture du catalogue par le back-office (specs/05 §3). Les routes de
// src/app/api/admin appellent ces fonctions après requireAdminApi. Les prix en
// lot sont dans admin-prices.ts, les vues dans admin-views.ts.

type Db = Prisma.TransactionClient;

// ---------- Schémas d'entrée ----------

export const cents = z.number().int().min(0).max(10_000_000).nullable();
const optionalId = z.string().max(191).nullable();

export const familyPatch = z
  .object({
    name: z.string().trim().min(1).max(60),
    tagline: z.string().trim().max(300),
    accent: familyAccentSchema,
    imageId: optionalId,
    entryFormulaId: optionalId,
    visible: z.boolean(),
  })
  .partial();

const offerFields = z.object({
  name: z.string().trim().min(1).max(80),
  format: z.string().trim().max(300),
  includes: z
    .array(z.string().trim().max(120))
    .transform((lines) => lines.filter((l) => l !== ""))
    .pipe(z.array(z.string()).max(12)),
  description: z.string(),
  audience: z.string().trim().max(190),
  tag: z.string().trim().max(30),
  places: z.array(placeSchema),
  imageId: optionalId,
  featuredFormulaId: optionalId,
  visible: z.boolean(),
});
export const offerPatch = offerFields.partial();
export const offerCreate = offerFields.partial().extend({
  familyId: z.string(),
  name: z.string().trim().min(1).max(80),
});

const formulaFields = z.object({
  label: z.string().trim().min(1).max(120),
  detail: z.string().trim().max(120),
  launchPriceCents: cents,
  fullPriceCents: cents,
  installments: z.number().int().min(1).max(12),
  unit: z.string().trim().max(40),
  priceText: z.string().trim().max(60),
  bookingMode: bookingModeSchema,
  durationMin: z.number().int().min(10).max(240).nullable(),
  adminNote: z.string().max(500),
  visible: z.boolean(),
});
export const formulaPatch = formulaFields.partial();
export const formulaCreate = formulaFields.partial().extend({
  offerId: z.string(),
  label: z.string().trim().min(1).max(120),
});

export const reorderInput = z.object({
  kind: z.enum(["family", "offer", "formula", "testimonial"]),
  id: z.string(),
  direction: z.enum(["up", "down"]),
});

// ---------- Règles communes ----------

interface PriceFields {
  launchPriceCents: number | null;
  fullPriceCents: number | null;
  installments: number;
  priceText: string;
  visible: boolean;
}

/** Erreurs de la règle de specs/05 §4.4 étape 3, par champ, dans l'ordre. */
export function priceErrors(p: PriceFields): Record<string, string> {
  const errors: Record<string, string> = {};
  const hasLaunch = p.launchPriceCents !== null;
  const hasFull = p.fullPriceCents !== null;
  if (hasLaunch !== hasFull) {
    errors[hasLaunch ? "fullPriceCents" : "launchPriceCents"] = "Renseigne les deux tarifs, ou aucun.";
  }
  if (!hasLaunch && !hasFull && p.priceText.trim() === "" && p.visible) {
    errors.priceText = "Indique un prix ou un texte à afficher.";
  }
  if (p.installments > 1 && !hasLaunch && !hasFull) {
    errors.installments = "Les mensualités demandent un prix.";
  }
  return errors;
}

function checkFormula(f: PriceFields & { bookingMode: string; durationMin: number | null }): void {
  if (f.bookingMode === "SLOT" && f.durationMin === null) {
    throw new ValidationFailed({ durationMin: "Indique la durée du rendez-vous." });
  }
  const errors = priceErrors(f);
  if (Object.keys(errors).length > 0) throw new PriceInvalid(errors);
}

async function checkMedia(id: string | null | undefined, field: string): Promise<void> {
  if (!id) return;
  if (!(await prisma.mediaFile.findUnique({ where: { id }, select: { id: true } }))) {
    throw new ValidationFailed({ [field]: "Cette image n'existe plus." });
  }
}

/** Minuscules sans accents, tirets entre les mots. */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

async function uniqueOfferSlug(name: string): Promise<string> {
  const base = slugify(name) || "offre";
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await prisma.offer.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
}

function offerData(input: z.infer<typeof offerPatch>): Prisma.OfferUncheckedUpdateInput {
  const { includes, places, description, ...rest } = input;
  const data: Prisma.OfferUncheckedUpdateInput = { ...rest };
  if (includes !== undefined) data.includes = includes.join("\n");
  if (places !== undefined) data.places = PLACES.filter((p) => places.includes(p)).join(",");
  if (description !== undefined) data.description = normalizeRichText(description, "Description") || null;
  return data;
}

async function inUse(formulaIds: string[]): Promise<boolean> {
  if (formulaIds.length === 0) return false;
  return (await prisma.booking.count({ where: { formulaId: { in: formulaIds } } })) > 0;
}

// ---------- Familles, offres, formules ----------

export async function updateFamily(id: string, input: z.infer<typeof familyPatch>): Promise<AdminFamilyFields> {
  if (!(await prisma.offerFamily.findUnique({ where: { id }, select: { id: true } }))) throw new NotFound();
  await checkMedia(input.imageId, "imageId");
  if (input.entryFormulaId) {
    const formula = await prisma.formula.findUnique({
      where: { id: input.entryFormulaId },
      select: { offer: { select: { familyId: true } } },
    });
    if (formula?.offer.familyId !== id) {
      throw new ValidationFailed({ entryFormulaId: "Choisis une formule de cette famille." });
    }
  }
  return toAdminFamilyFields(await prisma.offerFamily.update({ where: { id }, data: input }));
}

export async function createOffer(input: z.infer<typeof offerCreate>): Promise<AdminOffer> {
  const { familyId, ...fields } = input;
  if (!(await prisma.offerFamily.findUnique({ where: { id: familyId }, select: { id: true } }))) {
    throw new ValidationFailed({ familyId: "Famille introuvable." });
  }
  if (fields.featuredFormulaId) {
    throw new ValidationFailed({ featuredFormulaId: "Choisis une formule de cette offre." });
  }
  await checkMedia(fields.imageId, "imageId");
  const last = await prisma.offer.aggregate({ where: { familyId }, _max: { sortOrder: true } });
  const data = offerData({ format: "", includes: [], ...fields }) as Prisma.OfferUncheckedCreateInput;
  const created = await prisma.offer.create({
    data: {
      ...data,
      name: fields.name,
      familyId,
      slug: await uniqueOfferSlug(fields.name),
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
  });
  return loadOffer(created.id);
}

export async function updateOffer(id: string, input: z.infer<typeof offerPatch>): Promise<AdminOffer> {
  if (!(await prisma.offer.findUnique({ where: { id }, select: { id: true } }))) throw new NotFound();
  await checkMedia(input.imageId, "imageId");
  if (input.featuredFormulaId) {
    const formula = await prisma.formula.findUnique({ where: { id: input.featuredFormulaId } });
    if (formula?.offerId !== id) {
      throw new ValidationFailed({ featuredFormulaId: "Choisis une formule de cette offre." });
    }
  }
  await prisma.offer.update({ where: { id }, data: offerData(input) });
  return loadOffer(id);
}

export async function deleteOffer(id: string): Promise<void> {
  const offer = await prisma.offer.findUnique({ where: { id }, include: { formulas: { select: { id: true } } } });
  if (!offer) throw new NotFound();
  if (await inUse(offer.formulas.map((f) => f.id))) throw new CatalogItemInUse();
  await prisma.offer.delete({ where: { id } });
}

export async function createFormula(input: z.infer<typeof formulaCreate>): Promise<AdminFormula> {
  const { offerId, ...fields } = input;
  if (!(await prisma.offer.findUnique({ where: { id: offerId }, select: { id: true } }))) {
    throw new ValidationFailed({ offerId: "Offre introuvable." });
  }
  const merged = {
    launchPriceCents: null,
    fullPriceCents: null,
    installments: 1,
    priceText: "",
    visible: true,
    bookingMode: "REQUEST",
    durationMin: null,
    ...fields,
  };
  checkFormula(merged);
  const last = await prisma.formula.aggregate({ where: { offerId }, _max: { sortOrder: true } });
  const created = await prisma.formula.create({
    data: { ...merged, offerId, sortOrder: (last._max.sortOrder ?? -1) + 1 },
  });
  return toAdminFormula(created);
}

export async function updateFormula(id: string, input: z.infer<typeof formulaPatch>): Promise<AdminFormula> {
  const current = await prisma.formula.findUnique({ where: { id } });
  if (!current) throw new NotFound();
  checkFormula({ ...current, ...input });
  return toAdminFormula(await prisma.formula.update({ where: { id }, data: input }));
}

export async function deleteFormula(id: string): Promise<void> {
  if (!(await prisma.formula.findUnique({ where: { id }, select: { id: true } }))) throw new NotFound();
  if (await inUse([id])) throw new CatalogItemInUse();
  await prisma.formula.delete({ where: { id } });
}

// ---------- Ordre ----------

type Sortable = { id: string; sortOrder: number };

async function siblings(input: z.infer<typeof reorderInput>, db: Db): Promise<Sortable[]> {
  const select = { id: true, sortOrder: true } as const;
  const orderBy = [{ sortOrder: "asc" as const }, { id: "asc" as const }];
  switch (input.kind) {
    case "family":
      if (!(await db.offerFamily.findUnique({ where: { id: input.id } }))) throw new NotFound();
      return db.offerFamily.findMany({ select, orderBy });
    case "testimonial":
      if (!(await db.testimonial.findUnique({ where: { id: input.id } }))) throw new NotFound();
      return db.testimonial.findMany({ select, orderBy });
    case "offer": {
      const row = await db.offer.findUnique({ where: { id: input.id } });
      if (!row) throw new NotFound();
      return db.offer.findMany({ where: { familyId: row.familyId }, select, orderBy });
    }
    case "formula": {
      const row = await db.formula.findUnique({ where: { id: input.id } });
      if (!row) throw new NotFound();
      return db.formula.findMany({ where: { offerId: row.offerId }, select, orderBy });
    }
  }
}

async function writeOrder(kind: z.infer<typeof reorderInput>["kind"], id: string, sortOrder: number, db: Db) {
  const args = { where: { id }, data: { sortOrder } };
  if (kind === "family") await db.offerFamily.update(args);
  else if (kind === "offer") await db.offer.update(args);
  else if (kind === "formula") await db.formula.update(args);
  else await db.testimonial.update(args);
}

/** Échange un élément avec son voisin, puis réécrit les rangs de 0 à n-1 (specs/05 §3.3). */
export async function reorder(input: z.infer<typeof reorderInput>): Promise<Sortable[]> {
  return prisma.$transaction(async (db) => {
    const list = await siblings(input, db);
    const i = list.findIndex((item) => item.id === input.id);
    const j = input.direction === "up" ? i - 1 : i + 1;
    if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
    const result = list.map((item, index) => ({ id: item.id, sortOrder: index }));
    for (const item of result) await writeOrder(input.kind, item.id, item.sortOrder, db);
    return result;
  });
}
