import type { AvailabilityRule } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ValidationFailed } from "@/lib/http/errors";

// Plages hebdomadaires (specs/05 §5.2, specs/04 §4.2). Les minutes depuis minuit
// circulent dans l'API ; l'écran les saisit en HH:MM.

export const minuteOfDay = z
  .number()
  .int()
  .min(0, "Heure invalide.")
  .max(1440, "Heure invalide.")
  .multipleOf(15, "Choisis une heure au quart d'heure.");

const ruleFields = {
  weekday: z.number().int().min(1).max(7),
  startMin: minuteOfDay,
  endMin: minuteOfDay,
};

export const ruleInput = z.strictObject({ ...ruleFields, active: z.boolean().default(true) });

/** Sans valeur par défaut : un champ absent garde sa valeur enregistrée. */
export const rulePatch = z.strictObject({ ...ruleFields, active: z.boolean() }).partial();

export const OVERLAP = { startMin: "Cette plage en chevauche une autre." };

export interface RuleView {
  id: string;
  weekday: number;
  startMin: number;
  endMin: number;
  active: boolean;
}

export function toRuleView(r: AvailabilityRule): RuleView {
  return { id: r.id, weekday: r.weekday, startMin: r.startMin, endMin: r.endMin, active: r.active };
}

/** Lève `ValidationFailed` si la fin ne suit pas le début. */
export function assertRange(startMin: number, endMin: number): void {
  if (startMin >= endMin) throw new ValidationFailed({ endMin: "La fin doit suivre le début." });
}

/** Une plage active ne chevauche aucune autre plage active du même jour. */
export async function assertNoOverlap(rule: Omit<RuleView, "id">, exceptId?: string): Promise<void> {
  if (!rule.active) return;
  const clash = await prisma.availabilityRule.findFirst({
    where: {
      weekday: rule.weekday,
      active: true,
      startMin: { lt: rule.endMin },
      endMin: { gt: rule.startMin },
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
    select: { id: true },
  });
  if (clash) throw new ValidationFailed(OVERLAP);
}
