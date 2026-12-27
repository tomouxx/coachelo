import type { Booking, Prisma } from "@prisma/client";
import { z } from "zod";
import { bookingKindSchema, bookingStatusSchema, type BookingKind, type BookingStatus, type PriceTier } from "@/lib/catalog/types";
import { formulaPriceTexts, priceTextOf } from "@/lib/booking/price-text";
import { prisma } from "@/lib/db";
import { addDays, isDay, zurichToUtc } from "@/lib/time/zurich";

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

export interface BookingFilters {
  status?: BookingStatus;
  kind?: BookingKind;
  from?: string; // jour de Zurich, inclus
  to?: string; // jour de Zurich, inclus
}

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

/**
 * La période porte sur le rendez-vous (`startsAt`) d'un créneau et sur la date
 * de création d'une demande, chacun selon son onglet.
 */
function periodWhere(f: BookingFilters): Prisma.BookingWhereInput {
  if (!f.from && !f.to) return {};
  const range: Prisma.DateTimeFilter = {};
  if (f.from) range.gte = zurichToUtc(f.from, 0);
  if (f.to) range.lt = zurichToUtc(addDays(f.to, 1), 0);
  const slot = { kind: "SLOT", startsAt: range };
  const request = { kind: "REQUEST", createdAt: range };
  if (f.kind === "SLOT") return slot;
  if (f.kind === "REQUEST") return request;
  return { OR: [slot, request] };
}

export async function listBookings(f: BookingFilters = {}): Promise<BookingView[]> {
  const where: Prisma.BookingWhereInput = { ...periodWhere(f) };
  if (f.status) where.status = f.status;
  if (f.kind) where.kind = f.kind;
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
