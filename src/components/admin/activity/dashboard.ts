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

/** Libellé au singulier (zéro ou un) et au pluriel. */
type Label = [one: string, many: string];
const labelFor = (label: Label, value: number): string => (value > 1 ? label[1] : label[0]);

const BOOKING_COUNTERS: { label: Label; filters: BookingFiltersState }[] = [
  { label: ["Rendez-vous en attente", "Rendez-vous en attente"], filters: { tab: "rendez-vous", status: "PENDING", period: "" } },
  { label: ["Demande en attente", "Demandes en attente"], filters: { tab: "demandes", status: "PENDING", period: "" } },
  {
    label: ["Rendez-vous confirmé, 7 prochains jours", "Rendez-vous confirmés, 7 prochains jours"],
    filters: { tab: "rendez-vous", status: "CONFIRMED", period: "7j" },
  },
];
const MESSAGES_LABEL: Label = ["Message à traiter", "Messages à traiter"];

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
    ...BOOKING_COUNTERS.map((c, i) => ({ label: labelFor(c.label, bookings[i]), value: bookings[i], href: bookingsHref(c.filters) })),
    { label: labelFor(MESSAGES_LABEL, messages), value: messages, href: `/admin/messages?${new URLSearchParams(messagesQuery)}` },
  ];
}
