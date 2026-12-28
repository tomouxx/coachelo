import { countBookings, countMessages } from "@/lib/admin/activity";
import {
  bookingsHref,
  MESSAGES_OPEN,
  messageFiltersFromParams,
  toBookingFilters,
  type BookingFiltersState,
} from "./filters";

// Compteurs du tableau de bord (specs/05 §1.3). Chaque compteur part des filtres
// que porte son lien, et compte avec la clause de la liste que ce lien ouvre.

const BOOKING_COUNTERS: { label: string; filters: BookingFiltersState }[] = [
  { label: "Rendez-vous en attente", filters: { tab: "rendez-vous", status: "PENDING", period: "" } },
  { label: "Demandes en attente", filters: { tab: "demandes", status: "PENDING", period: "" } },
  { label: "Rendez-vous confirmés, 7 prochains jours", filters: { tab: "rendez-vous", status: "CONFIRMED", period: "7j" } },
];

export interface DashboardCounter {
  label: string;
  value: number;
  href: string;
}

export async function dashboardCounters(today: string): Promise<DashboardCounter[]> {
  const messagesQuery = { statut: MESSAGES_OPEN };
  const [messages, ...bookings] = await Promise.all([
    countMessages(messageFiltersFromParams(messagesQuery)),
    ...BOOKING_COUNTERS.map((c) => countBookings(toBookingFilters(c.filters, today))),
  ]);
  return [
    ...BOOKING_COUNTERS.map((c, i) => ({ label: c.label, value: bookings[i], href: bookingsHref(c.filters) })),
    { label: "Messages à traiter", value: messages, href: `/admin/messages?${new URLSearchParams(messagesQuery)}` },
  ];
}
