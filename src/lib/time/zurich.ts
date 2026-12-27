// Jours civils et heures murales à Zurich (specs/04 §2). Module sans
// dépendance, importable côté serveur comme côté navigateur.

export const ZONE = "Europe/Zurich";
export type Day = string;

/** Erreur interne (500, specs/04 §7) : l'entrée publique est déjà validée par zod. */
export class InvalidDay extends Error {
  constructor(value: string) {
    super(`Jour invalide : ${value}`);
    this.name = "InvalidDay";
  }
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function parts(day: Day): [number, number, number] {
  const [y, m, d] = day.split("-").map(Number);
  return [y, m, d];
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

export function isDay(value: string): value is Day {
  if (!DAY_RE.test(value)) return false;
  const [y, m, d] = parts(value);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

const zurichParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function utcToZurich(date: Date): { day: Day; minutes: number } {
  const p: Record<string, string> = {};
  for (const { type, value } of zurichParts.formatToParts(date)) p[type] = value;
  return {
    day: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

export function todayInZurich(now: Date = new Date()): Day {
  return utcToZurich(now).day;
}

/** Décalage de Zurich par rapport à UTC à l'instant `t`, en millisecondes. */
function offset(t: number): number {
  const p = utcToZurich(new Date(t));
  const [y, m, d] = parts(p.day);
  return Date.UTC(y, m - 1, d, 0, p.minutes) - t;
}

/**
 * Instant UTC d'une heure murale à Zurich. Une heure inexistante est lue une
 * heure plus tard, une heure double désigne la seconde (heure d'hiver).
 */
export function zurichToUtc(day: Day, minutes: number): Date {
  if (!isDay(day) || !Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
    throw new InvalidDay(isDay(day) ? `${day} ${minutes}` : day);
  }
  const [y, m, d] = parts(day);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const t1 = guess - offset(guess);
  const t2 = guess - offset(t1);
  return new Date(t2);
}

export function weekdayOf(day: Day): number {
  const [y, m, d] = parts(day);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

export function addDays(day: Day, n: number): Day {
  const [y, m, d] = parts(day);
  const date = new Date(Date.UTC(y, m - 1, d) + n * 86_400_000);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

const dayFormats = {
  short: new Intl.DateTimeFormat("fr-CH", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }),
  long: new Intl.DateTimeFormat("fr-CH", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
};

export function formatDay(day: Day, style: "long" | "short"): string {
  const [y, m, d] = parts(day);
  return dayFormats[style].format(new Date(Date.UTC(y, m - 1, d, 12)));
}

export function formatMinutes(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}
