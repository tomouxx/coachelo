// Statut, notes et suppression d'une réservation : specs/05 §5.1, specs/04 §4.5.
import { requireAdminApi } from "@/lib/auth/session";
import { updateBooking } from "@/lib/booking/create";
import { sendBookingConfirmed } from "@/lib/booking/notify";
import { prisma } from "@/lib/db";
import { BookingNotFound } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { bookingPatch, toBookingViews } from "../view";

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  const { status, notes } = await parseJson(req, bookingPatch);
  const { booking, becameConfirmed } = await updateBooking(id, {
    status,
    notes: notes === undefined ? undefined : notes || null,
  });
  if (becameConfirmed) await sendBookingConfirmed(booking);
  return json((await toBookingViews([booking]))[0]);
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  if (!(await prisma.booking.findUnique({ where: { id }, select: { id: true } }))) throw new BookingNotFound();
  await prisma.booking.delete({ where: { id } });
  return json({ ok: true });
});
