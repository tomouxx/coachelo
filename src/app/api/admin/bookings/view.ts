import type { Booking, Prisma } from "@prisma/client";
import { z } from "zod";
import { bookingsWhere, type BookingFilters } from "@/lib/admin/activity";
import { bookingKindSchema, bookingStatusSchema, type BookingKind, type BookingStatus, type PriceTier } from "@/lib/catalog/types";
import { formulaPriceTexts, priceTextOf } from "@/lib/booking/price-text";
import { prisma } from "@/lib/db";
import { isDay } from "@/lib/time/zurich";

// Réservations du back-office (specs/05 §5.1) : filtres, liste et forme des réponses.

export const MAX_BOOKINGS = 200;

const day = z.string().refine(isDay, "Date invalide.");

/** Paramètres de `GET /api/admin/bookings` ; une valeur vide vaut « tous ». */
export const bookingsQuery = z.object({
  statut: z.union([bookingStatusSchema, z.literal("")]).optional(),
  kind: z.union([bookingKindSchema, z.literal("")]).optional(),
  du: z.union([day, z.literal("")]).optional(),
  au: z.union([day, z.literal("")]).optional(),
});

export function filtersFromQuery(q: z.infer<typeof bookingsQuery>): BookingFilters {
  return {
    status: q.statut || undefined,
    kind: q.kind || undefined,
    from: q.du || undefined,
    to: q.au || undefined,
  };
}

export const bookingPatch = z.strictObject({
  status: bookingStatusSchema.optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
});

export interface BookingView {
  id: string;
  kind: BookingKind;
  status: BookingStatus;
  offerName: string;
  formulaLabel: string;
  priceCents: number | null;
  /** Texte affiché quand `priceCents` est nul (« Offerte », « Sur demande »), vide sinon. */
  priceText: string;
  priceTier: PriceTier;
  day: string | null;
  startMin: number | null;
  durationMin: number | null;
  startsAt: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  goal: string | null;
  message: string | null;
  notes: string | null;
  createdAt: string;
}

export function toBookingView(b: Booking, texts: Map<string, string> = new Map()): BookingView {
  return {
    id: b.id,
    kind: bookingKindSchema.catch("REQUEST").parse(b.kind),
    status: bookingStatusSchema.catch("PENDING").parse(b.status),
    offerName: b.offerName,
    formulaLabel: b.formulaLabel,
    priceCents: b.priceCents,
    priceText: priceTextOf(b, texts),
    priceTier: b.priceTier === "LAUNCH" || b.priceTier === "FULL" ? b.priceTier : "NONE",
    day: b.day,
    startMin: b.startMin,
    durationMin: b.durationMin,
    startsAt: b.startsAt?.toISOString() ?? null,
    firstName: b.firstName,
    lastName: b.lastName,
    email: b.email,
    phone: b.phone,
    goal: b.goal,
    message: b.message,
    notes: b.notes,
    createdAt: b.createdAt.toISOString(),
  };
}

export async function listBookings(f: BookingFilters = {}): Promise<BookingView[]> {
  const where = bookingsWhere(f);
  const orderBy: Prisma.BookingOrderByWithRelationInput[] =
    f.kind === "SLOT" ? [{ startsAt: "asc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "desc" }];
  const rows = await prisma.booking.findMany({ where, orderBy, take: MAX_BOOKINGS });
  return toBookingViews(rows);
}

/** Vues de réservations, avec le texte de prix de leur formule quand le montant est nul. */
export async function toBookingViews(rows: Booking[]): Promise<BookingView[]> {
  const texts = await formulaPriceTexts(rows);
  return rows.map((b) => toBookingView(b, texts));
}
