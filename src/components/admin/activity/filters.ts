import type { BookingFilters } from "@/app/api/admin/bookings/view";
import { bookingStatusSchema, type BookingKind, type BookingStatus } from "@/lib/catalog/types";
import { isPeriod, periodRange, type Period } from "./format";

// Filtres de l'écran Réservations, portés par l'URL (`?onglet=`, `?statut=`,
// `?periode=`), lus par la page serveur et par le composant client.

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

export function filtersFromParams(params: Record<string, string | string[] | undefined>): BookingFiltersState {
  const one = (key: string) => {
    const v = params[key];
    return Array.isArray(v) ? v[0] : v;
  };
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
