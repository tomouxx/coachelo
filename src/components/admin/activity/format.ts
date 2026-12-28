import type { BookingStatus, PriceTier } from "@/lib/catalog/types";
import { addDays, formatDay, formatMinutes, utcToZurich } from "@/lib/time/zurich";

// Libellés et conversions des écrans d'activité. Aucun calcul de date avec le
// fuseau du navigateur : le jour courant vient du serveur (specs/04 §9).

export const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  COMPLETED: "Effectuée",
  NO_SHOW: "Absente",
};

export const STATUSES = Object.keys(STATUS_LABELS) as BookingStatus[];

export const TIER_LABELS: Record<PriceTier, string> = {
  LAUNCH: "Tarif de lancement",
  FULL: "Tarif plein",
  NONE: "Sans tarif",
};

export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export type Period = "" | "7j" | "a-venir" | "passees";

export const PERIODS: { value: Period; label: string }[] = [
  { value: "", label: "Toutes les dates" },
  { value: "7j", label: "7 prochains jours" },
  { value: "a-venir", label: "À venir" },
  { value: "passees", label: "Passées" },
];

export function isPeriod(value: string | undefined): value is Period {
  return PERIODS.some((p) => p.value === value);
}

/**
 * Jours `du` et `au` (inclus) d'une période, à partir du jour courant à
 * Zurich. « 7 prochains jours » compte sept jours civils, aujourd'hui compris.
 */
export function periodRange(period: Period, today: string): { du: string; au: string } {
  switch (period) {
    case "7j":
      return { du: today, au: addDays(today, 6) };
    case "a-venir":
      return { du: today, au: "" };
    case "passees":
      return { du: "", au: addDays(today, -1) };
    default:
      return { du: "", au: "" };
  }
}

/** `HH:MM` (ou `H:MM`) vers des minutes depuis minuit, au quart d'heure ; `null` si invalide. */
export function parseTime(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (minutes > 59 || hours > 24) return null;
  const total = hours * 60 + minutes;
  if (total > 1440 || total % 15 !== 0) return null;
  return total;
}

export function formatTime(minutes: number): string {
  return formatMinutes(minutes);
}

/** Date et heure à Zurich d'un instant ISO, ex. « 12 janvier 2027 à 08:00 ». */
export function formatInstant(iso: string): string {
  const { day, minutes } = utcToZurich(new Date(iso));
  return `${formatDay(day, "short")} à ${formatMinutes(minutes)}`;
}

/** Rendez-vous d'un créneau, ex. « lundi, 18 janvier 2027, 09:00 (60 min) ». */
export function formatSlot(day: string, startMin: number, durationMin: number | null): string {
  const duration = durationMin ? ` (${durationMin} min)` : "";
  return `${formatDay(day, "long")}, ${formatMinutes(startMin)}${duration}`;
}
