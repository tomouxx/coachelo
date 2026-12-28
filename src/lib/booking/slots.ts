// Plages et créneaux d'un jour (specs/04 §4.1 à §4.3). Un jour est une chaîne
// YYYY-MM-DD, le seul passage vers un instant est zurichToUtc.
import type { AvailabilityException, AvailabilityRule } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, formatMinutes, todayInZurich, weekdayOf, zurichToUtc, type Day } from "@/lib/time/zurich";

export const SLOT_STEP_MIN = 15; // pas de la grille et taille d'un bucket
export const MIN_NOTICE_MIN = 720; // délai minimal avant un créneau : 12 heures
export const HORIZON_DAYS = 90; // dernier jour réservable : aujourd'hui + 90

export interface Range {
  startMin: number;
  endMin: number;
}

export interface Slot {
  startMin: number;
  label: string;
}

type RuleRow = Pick<AvailabilityRule, "weekday" | "startMin" | "endMin">;
type ExceptionRow = Pick<AvailabilityException, "allDayOff" | "startMin" | "endMin">;

function isRange(startMin: number | null, endMin: number | null): boolean {
  return startMin !== null && endMin !== null && 0 <= startMin && startMin < endMin && endMin <= 1440;
}

/** Tri par début, puis fusion des plages qui se touchent ou se chevauchent. */
export function mergeRanges(ranges: Range[]): Range[] {
  const sorted = [...ranges].sort((a, b) => a.startMin - b.startMin);
  const merged: Range[] = [];
  for (const r of sorted) {
    const last = merged.at(-1);
    if (last && r.startMin <= last.endMin) last.endMin = Math.max(last.endMin, r.endMin);
    else merged.push({ ...r });
  }
  return merged;
}

/** Étapes 2 à 5 de getDayRanges, sur des lignes déjà lues (règles actives seulement). */
function rangesOf(day: Day, rules: RuleRow[], exceptions: ExceptionRow[]): Range[] {
  if (exceptions.some((e) => e.allDayOff)) return [];
  const special = exceptions.filter((e) => isRange(e.startMin, e.endMin));
  const source = special.length > 0 ? special : rules.filter((r) => r.weekday === weekdayOf(day));
  return mergeRanges(
    source
      .filter((r) => isRange(r.startMin, r.endMin))
      .map((r) => ({ startMin: r.startMin as number, endMin: r.endMin as number })),
  );
}

export async function getDayRanges(day: Day): Promise<Range[]> {
  const [exceptions, rules] = await Promise.all([
    prisma.availabilityException.findMany({ where: { day } }),
    prisma.availabilityRule.findMany({ where: { active: true, weekday: weekdayOf(day) } }),
  ]);
  return rangesOf(day, rules, exceptions);
}

/** Jours de l'intervalle, bornes comprises, sans aucune plage. Deux requêtes. */
export async function getClosedDays(from: Day, to: Day): Promise<Day[]> {
  const [rules, exceptions] = await Promise.all([
    prisma.availabilityRule.findMany({ where: { active: true } }),
    prisma.availabilityException.findMany({ where: { day: { gte: from, lte: to } } }),
  ]);
  const byDay = new Map<Day, ExceptionRow[]>();
  for (const e of exceptions) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  const closed: Day[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (rangesOf(day, rules, byDay.get(day) ?? []).length === 0) closed.push(day);
  }
  return closed;
}

/** Buckets occupés par un créneau : un toutes les 15 minutes, arrondi au-dessus. */
export function bucketsFor(startMin: number, durationMin: number): number[] {
  const need = Math.ceil(durationMin / SLOT_STEP_MIN);
  return Array.from({ length: need }, (_, i) => startMin + i * SLOT_STEP_MIN);
}

export async function getAvailableSlots(day: Day, durationMin: number, now: Date = new Date()): Promise<Slot[]> {
  const today = todayInZurich(now);
  if (day < today || day > addDays(today, HORIZON_DAYS)) return [];
  const ranges = await getDayRanges(day);
  if (ranges.length === 0) return [];
  const rows = await prisma.bookingBucket.findMany({ where: { day }, select: { bucket: true } });
  const taken = new Set(rows.map((r) => r.bucket));
  const earliest = now.getTime() + MIN_NOTICE_MIN * 60_000;
  const slots: Slot[] = [];
  for (const range of ranges) {
    const first = Math.ceil(range.startMin / SLOT_STEP_MIN) * SLOT_STEP_MIN;
    for (let start = first; start + durationMin <= range.endMin; start += SLOT_STEP_MIN) {
      if (bucketsFor(start, durationMin).some((b) => taken.has(b))) continue;
      if (zurichToUtc(day, start).getTime() < earliest) continue;
      slots.push({ startMin: start, label: formatMinutes(start) });
    }
  }
  return slots.sort((a, b) => a.startMin - b.startMin);
}
