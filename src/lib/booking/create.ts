// Création et mise à jour d'une réservation (specs/04 §4.5). La fin du
// créneau, la durée, le prix et le palier viennent de la formule lue en base.
import { Prisma, type Booking } from "@prisma/client";
import { currentPrice, type DisplayPrice } from "@/lib/catalog/pricing";
import { getFormulaForBooking, getPricingContext } from "@/lib/catalog/queries";
import type { BookingStatus } from "@/lib/catalog/types";
import { prisma } from "@/lib/db";
import {
  BookingKindMismatch,
  BookingNotFound,
  FormulaNotBookable,
  FormulaNotFound,
  SlotTaken,
  SlotUnavailable,
} from "@/lib/http/errors";
import { zurichToUtc } from "@/lib/time/zurich";
import type { BookingInput } from "./schema";
import { bucketsFor, getAvailableSlots } from "./slots";

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

function bucketRows(day: string, startMin: number, durationMin: number) {
  return bucketsFor(startMin, durationMin).map((bucket) => ({ day, bucket }));
}

function orNull(value: string | undefined): string | null {
  return value ? value : null;
}

/** `createBooking`, avec le prix calculé, dont la route tire le texte du récapitulatif. */
export async function createBookingWithPrice(
  input: BookingInput,
  opts: { now?: Date } = {},
): Promise<{ booking: Booking; price: DisplayPrice }> {
  const now = opts.now ?? new Date();
  const b = await getFormulaForBooking(input.formulaId);
  if (!b) throw new FormulaNotFound();
  const mode = b.formula.bookingMode;
  if (mode === "NONE") throw new FormulaNotBookable();
  if (mode !== input.kind) throw new BookingKindMismatch(mode);

  const price = currentPrice(b.formula, await getPricingContext(now));
  const common = {
    kind: input.kind,
    formulaId: b.formula.id,
    offerName: b.offer.name,
    formulaLabel: b.formula.label,
    priceCents: price.totalCents,
    priceTier: price.tier,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    goal: orNull(input.goal),
    message: orNull(input.message),
    status: "PENDING",
  };

  if (input.kind === "REQUEST") {
    return { booking: await prisma.booking.create({ data: common }), price };
  }

  const durationMin = b.formula.durationMin;
  if (!durationMin) throw new FormulaNotBookable();
  const slots = await getAvailableSlots(input.day, durationMin, now);
  if (!slots.some((s) => s.startMin === input.startMin)) throw new SlotUnavailable();

  const startsAt = zurichToUtc(input.day, input.startMin);
  const endsAt = new Date(startsAt.getTime() + durationMin * 60_000);
  try {
    const booking = await prisma.booking.create({
      data: {
        ...common,
        day: input.day,
        startMin: input.startMin,
        durationMin,
        startsAt,
        endsAt,
        buckets: { create: bucketRows(input.day, input.startMin, durationMin) },
      },
    });
    return { booking, price };
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlotTaken();
    throw err;
  }
}

export async function createBooking(input: BookingInput, opts?: { now?: Date }): Promise<Booking> {
  return (await createBookingWithPrice(input, opts)).booking;
}

export async function updateBooking(
  id: string,
  patch: { status?: BookingStatus; notes?: string | null },
): Promise<{ booking: Booking; becameConfirmed: boolean }> {
  const current = await prisma.booking.findUnique({ where: { id } });
  if (!current) throw new BookingNotFound();

  const next = patch.status ?? current.status;
  const data: Prisma.BookingUpdateInput = {};
  if (patch.status !== undefined) data.status = patch.status;
  if (patch.notes !== undefined) data.notes = patch.notes;

  const wasCancelled = current.status === "CANCELLED";
  if (next === "CANCELLED" && !wasCancelled) {
    data.buckets = { deleteMany: {} };
  } else if (wasCancelled && next !== "CANCELLED" && current.kind === "SLOT") {
    const { day, startMin, durationMin } = current;
    if (day !== null && startMin !== null && durationMin !== null) {
      data.buckets = { create: bucketRows(day, startMin, durationMin) };
    }
  }

  try {
    const booking = await prisma.booking.update({ where: { id }, data });
    return { booking, becameConfirmed: next === "CONFIRMED" && current.status !== "CONFIRMED" };
  } catch (err) {
    if (isUniqueViolation(err)) throw new SlotTaken();
    throw err;
  }
}
