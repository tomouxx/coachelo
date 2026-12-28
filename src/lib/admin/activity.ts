import type { Prisma } from "@prisma/client";
import type { BookingKind, BookingStatus } from "@/lib/catalog/types";
import { prisma } from "@/lib/db";
import { addDays, zurichToUtc } from "@/lib/time/zurich";

// Filtres des listes du back-office (specs/05 §1.3, §5.1, §5.3). La liste et le
// compteur du tableau de bord qui l'ouvre lisent la même clause `where`.

export interface BookingFilters {
  status?: BookingStatus;
  kind?: BookingKind;
  from?: string; // jour de Zurich, inclus
  to?: string; // jour de Zurich, inclus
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

export function bookingsWhere(f: BookingFilters = {}): Prisma.BookingWhereInput {
  const where: Prisma.BookingWhereInput = { ...periodWhere(f) };
  if (f.status) where.status = f.status;
  if (f.kind) where.kind = f.kind;
  return where;
}

export function countBookings(f: BookingFilters = {}): Promise<number> {
  return prisma.booking.count({ where: bookingsWhere(f) });
}

export interface MessageFilters {
  handled?: boolean;
}

export function messagesWhere(f: MessageFilters = {}): Prisma.ContactMessageWhereInput {
  return f.handled === undefined ? {} : { handled: f.handled };
}

export function countMessages(f: MessageFilters = {}): Promise<number> {
  return prisma.contactMessage.count({ where: messagesWhere(f) });
}
