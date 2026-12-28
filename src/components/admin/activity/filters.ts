import type { BookingFilters, MessageFilters } from "@/lib/admin/activity";
import { bookingStatusSchema, type BookingKind, type BookingStatus } from "@/lib/catalog/types";
import { isPeriod, periodRange, type Period } from "./format";

// Filtres des écrans Réservations (`?onglet=`, `?statut=`, `?periode=`) et
// Messages (`?statut=a-traiter`), portés par l'URL, lus par les pages serveur,
// par le composant client et par les compteurs du tableau de bord.

export const BOOKING_TABS: { slug: string; label: string; kind: BookingKind }[] = [
  { slug: "rendez-vous", label: "Rendez-vous", kind: "SLOT" },
  { slug: "demandes", label: "Demandes", kind: "REQUEST" },
];

export interface BookingFiltersState {
  tab: string;
  status: BookingStatus | "";
  period: Period;
}

export function kindOfTab(tab: string): BookingKind {
  return BOOKING_TABS.find((t) => t.slug === tab)?.kind ?? "SLOT";
}

type SearchParams = Record<string, string | string[] | undefined>;

function param(params: SearchParams, key: string): string | undefined {
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

export function filtersFromParams(params: SearchParams): BookingFiltersState {
  const one = (key: string) => param(params, key);
  const tab = one("onglet");
  const status = bookingStatusSchema.safeParse(one("statut"));
  const period = one("periode");
  return {
    tab: BOOKING_TABS.some((t) => t.slug === tab) ? tab! : BOOKING_TABS[0].slug,
    status: status.success ? status.data : "",
    period: isPeriod(period) ? period : "",
  };
}

/** Filtres de la lecture en base, pour la page comme pour la route. */
export function toBookingFilters(f: BookingFiltersState, today: string): BookingFilters {
  const { du, au } = periodRange(f.period, today);
  return { kind: kindOfTab(f.tab), status: f.status || undefined, from: du || undefined, to: au || undefined };
}

/** Paramètres de `GET /api/admin/bookings`. */
export function bookingsQueryString(f: BookingFiltersState, today: string): string {
  const { du, au } = periodRange(f.period, today);
  return new URLSearchParams({ kind: kindOfTab(f.tab), statut: f.status, du, au }).toString();
}

/** Adresse de l'écran Réservations ouvert sur ces filtres. */
export function bookingsHref(f: BookingFiltersState): string {
  const qs = new URLSearchParams({ onglet: f.tab });
  if (f.status) qs.set("statut", f.status);
  if (f.period) qs.set("periode", f.period);
  return `/admin/reservations?${qs}`;
}

/** Valeur de `?statut=` de l'écran Messages qui ne garde que les messages à traiter. */
export const MESSAGES_OPEN = "a-traiter";

export function messageFiltersFromParams(params: SearchParams): MessageFilters {
  return param(params, "statut") === MESSAGES_OPEN ? { handled: false } : {};
}
