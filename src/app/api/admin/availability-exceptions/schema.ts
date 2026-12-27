import type { AvailabilityException } from "@prisma/client";
import { z } from "zod";
import { minuteOfDay } from "@/app/api/admin/availability-rules/schema";
import { ValidationFailed } from "@/lib/http/errors";
import { isDay, todayInZurich } from "@/lib/time/zurich";

// Exceptions datées (specs/05 §5.2, specs/04 §4.2) : fermeture du jour ou plage
// particulière. Le jour circule en YYYY-MM-DD, sans objet Date.

export const exceptionInput = z.strictObject({
  day: z.string().refine(isDay, "Date invalide."),
  allDayOff: z.boolean().default(false),
  startMin: minuteOfDay.nullable().optional(),
  endMin: minuteOfDay.nullable().optional(),
  note: z.string().trim().max(190).default(""),
});

export type ExceptionInput = z.infer<typeof exceptionInput>;

export interface ExceptionView {
  id: string;
  day: string;
  allDayOff: boolean;
  startMin: number | null;
  endMin: number | null;
  note: string;
}

export function toExceptionView(e: AvailabilityException): ExceptionView {
  return { id: e.id, day: e.day, allDayOff: e.allDayOff, startMin: e.startMin, endMin: e.endMin, note: e.note };
}

/** Données à écrire : jour non passé, puis fermeture (minutes nulles) ou plage valide. */
export function exceptionData(input: ExceptionInput, now: Date = new Date()) {
  if (input.day < todayInZurich(now)) throw new ValidationFailed({ day: "Cette date est passée." });
  if (input.allDayOff) {
    return { day: input.day, allDayOff: true, startMin: null, endMin: null, note: input.note };
  }
  const { startMin, endMin } = input;
  if (startMin == null) throw new ValidationFailed({ startMin: "Indique l'heure de début." });
  if (endMin == null) throw new ValidationFailed({ endMin: "Indique l'heure de fin." });
  if (startMin >= endMin) throw new ValidationFailed({ endMin: "La fin doit suivre le début." });
  return { day: input.day, allDayOff: false, startMin, endMin, note: input.note };
}
