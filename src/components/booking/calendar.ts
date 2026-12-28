// Calendrier du parcours de réservation (specs/04 §5, règles 3 et 4).
// Fonctions pures sur des jours YYYY-MM-DD : aucune lecture de l'horloge,
// aucune méthode Date en heure locale, le fuseau du navigateur n'intervient pas.
import { addDays, weekdayOf, type Day } from "@/lib/time/zurich";

export interface CalendarBounds {
  today: Day;
  lastDay: Day;
  closedDays: Day[];
}

export interface Month {
  year: number;
  month: number; // 1 à 12
}

const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];
const WEEKDAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

/** En-têtes de colonne, lundi en premier. */
export const WEEKDAY_HEADERS = WEEKDAYS.map((name) => ({ short: name.slice(0, 1).toUpperCase(), name }));

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

export function dayOf(year: number, month: number, date: number): Day {
  return `${pad(year, 4)}-${pad(month)}-${pad(date)}`;
}

export function monthOf(day: Day): Month {
  const [year, month] = day.split("-").map(Number);
  return { year, month };
}

export function addMonths({ year, month }: Month, n: number): Month {
  const index = year * 12 + (month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function compareMonths(a: Month, b: Month): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function daysInMonth(year: number, month: number): number {
  const first = dayOf(year, month, 1);
  const next = addMonths({ year, month }, 1);
  const nextFirst = dayOf(next.year, next.month, 1);
  let count = 28;
  while (addDays(first, count) !== nextFirst) count += 1;
  return count;
}

/**
 * Semaines du mois, lundi en première colonne. Une case hors du mois vaut
 * `null`. Chaque case non vide porte le jour exact qui partira au serveur.
 */
export function monthGrid(year: number, month: number): (Day | null)[][] {
  const first = dayOf(year, month, 1);
  const total = daysInMonth(year, month);
  const cells: (Day | null)[] = Array.from({ length: weekdayOf(first) - 1 }, () => null);
  for (let i = 0; i < total; i += 1) cells.push(addDays(first, i));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (Day | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** « décembre 2026 ». */
export function monthLabel({ year, month }: Month): string {
  return `${MONTHS[month - 1]} ${year}`;
}

/** « mercredi 28 avril 2027 », étiquette complète d'une case. */
export function dayLabel(day: Day): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${WEEKDAYS[weekdayOf(day) - 1]} ${date} ${MONTHS[month - 1]} ${year}`;
}

export function isSelectable(day: Day, bounds: CalendarBounds): boolean {
  return day >= bounds.today && day <= bounds.lastDay && !bounds.closedDays.includes(day);
}

/** Mois atteignables : de celui de `today` à celui de `lastDay`. */
export function monthInRange(m: Month, bounds: CalendarBounds): boolean {
  return compareMonths(m, monthOf(bounds.today)) >= 0 && compareMonths(m, monthOf(bounds.lastDay)) <= 0;
}

/** Premier jour réservable du mois, ou `null`. */
export function firstSelectable(m: Month, bounds: CalendarBounds): Day | null {
  const total = daysInMonth(m.year, m.month);
  for (let d = 1; d <= total; d += 1) {
    const day = dayOf(m.year, m.month, d);
    if (isSelectable(day, bounds)) return day;
  }
  return null;
}

export type CalendarKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "PageUp" | "PageDown";

const DAY_STEPS: Partial<Record<CalendarKey, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/**
 * Jour qui reçoit le focus après une touche, en sautant les jours fermés.
 * `null` quand aucun jour réservable n'existe dans cette direction.
 */
export function moveFocus(from: Day, key: CalendarKey, bounds: CalendarBounds): Day | null {
  const step = DAY_STEPS[key];
  if (step !== undefined) {
    for (let day = addDays(from, step); day >= bounds.today && day <= bounds.lastDay; day = addDays(day, step)) {
      if (isSelectable(day, bounds)) return day;
    }
    return null;
  }
  const target = addMonths(monthOf(from), key === "PageUp" ? -1 : 1);
  if (!monthInRange(target, bounds)) return null;
  const date = Math.min(Number(from.slice(8)), daysInMonth(target.year, target.month));
  const wanted = dayOf(target.year, target.month, date);
  if (isSelectable(wanted, bounds)) return wanted;
  const total = daysInMonth(target.year, target.month);
  for (let offset = 1; offset < total; offset += 1) {
    for (const d of [date + offset, date - offset]) {
      if (d < 1 || d > total) continue;
      const day = dayOf(target.year, target.month, d);
      if (isSelectable(day, bounds)) return day;
    }
  }
  return null;
}
