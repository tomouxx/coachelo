import { z } from "zod";
import { prisma } from "@/lib/db";
import { NotFound, PriceInvalid, StaleData } from "@/lib/http/errors";
import { getSettings, setSettings } from "@/lib/settings/store";
import { cents, priceErrors } from "./admin";
import { toAdminFormula, type AdminFormula } from "./admin-views";

// Prix en lot, historique et restauration (specs/05 §4.4 et §4.6).

const priceRow = z.object({
  id: z.string(),
  updatedAt: z.string(),
  label: z.string().trim().min(1).max(120),
  launchPriceCents: cents,
  fullPriceCents: cents,
  installments: z.number().int().min(1).max(12),
  unit: z.string().trim().max(40),
  priceText: z.string().trim().max(60),
  visible: z.boolean(),
  adminNote: z.string().max(500),
});
export type PriceRow = z.infer<typeof priceRow>;
export const pricesInput = z.object({
  launchUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  rows: z.array(priceRow).max(200),
});

export interface PricesResult {
  launchUntil: string;
  rows: AdminFormula[];
}

/** Enregistrement tout ou rien de la date et des lignes (specs/05 §4.4). */
export async function savePrices(input: z.infer<typeof pricesInput>, by: string): Promise<PricesResult> {
  const ids = input.rows.map((r) => r.id);
  const current = new Map(
    (await prisma.formula.findMany({ where: { id: { in: ids } } })).map((f) => [f.id, f]),
  );
  if (ids.some((id) => !current.has(id))) throw new NotFound();

  const fields: Record<string, string> = {};
  for (const row of input.rows) {
    for (const [field, message] of Object.entries(priceErrors(row))) {
      fields[`rows.${row.id}.${field}`] = message;
    }
  }
  if (Object.keys(fields).length > 0) throw new PriceInvalid(fields);
  if (input.rows.some((r) => current.get(r.id)!.updatedAt.toISOString() !== r.updatedAt)) {
    throw new StaleData();
  }

  const rows = await prisma.$transaction(async (tx) => {
    if (input.launchUntil !== undefined) {
      await setSettings({ "pricing.launchUntil": input.launchUntil }, by, tx);
    }
    const saved: AdminFormula[] = [];
    for (const { id, updatedAt: _updatedAt, ...data } of input.rows) {
      const before = current.get(id)!;
      if (before.launchPriceCents !== data.launchPriceCents || before.fullPriceCents !== data.fullPriceCents) {
        await tx.priceHistory.create({
          data: {
            formulaId: id,
            launchPriceCents: before.launchPriceCents,
            fullPriceCents: before.fullPriceCents,
            changedBy: by,
          },
        });
      }
      saved.push(toAdminFormula(await tx.formula.update({ where: { id }, data })));
    }
    return saved;
  });
  const settings = await getSettings();
  return { launchUntil: input.launchUntil ?? settings["pricing.launchUntil"] ?? "", rows };
}

export interface PriceHistoryItem {
  id: string;
  launchPriceCents: number | null;
  fullPriceCents: number | null;
  changedAt: string;
  changedBy: string;
}

export async function priceHistory(formulaId: string): Promise<PriceHistoryItem[]> {
  if (!(await prisma.formula.findUnique({ where: { id: formulaId }, select: { id: true } }))) {
    throw new NotFound();
  }
  const rows = await prisma.priceHistory.findMany({
    where: { formulaId },
    orderBy: [{ changedAt: "desc" }, { id: "desc" }],
    take: 20,
  });
  return rows.map((r) => ({
    id: r.id,
    launchPriceCents: r.launchPriceCents,
    fullPriceCents: r.fullPriceCents,
    changedAt: r.changedAt.toISOString(),
    changedBy: r.changedBy,
  }));
}

/** Garde les prix actuels dans l'historique, puis applique ceux de la ligne citée. */
export async function restorePrice(formulaId: string, historyId: string, by: string): Promise<AdminFormula> {
  return prisma.$transaction(async (tx) => {
    const formula = await tx.formula.findUnique({ where: { id: formulaId } });
    const entry = await tx.priceHistory.findUnique({ where: { id: historyId } });
    if (!formula || !entry || entry.formulaId !== formulaId) throw new NotFound();
    await tx.priceHistory.create({
      data: {
        formulaId,
        launchPriceCents: formula.launchPriceCents,
        fullPriceCents: formula.fullPriceCents,
        changedBy: by,
      },
    });
    const updated = await tx.formula.update({
      where: { id: formulaId },
      data: { launchPriceCents: entry.launchPriceCents, fullPriceCents: entry.fullPriceCents },
    });
    return toAdminFormula(updated);
  });
}
