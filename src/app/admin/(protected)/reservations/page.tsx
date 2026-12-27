import type { Metadata } from "next";
import { listBookings } from "@/app/api/admin/bookings/view";
import BookingsScreen from "@/components/admin/activity/BookingsScreen";
import { filtersFromParams, toBookingFilters } from "@/components/admin/activity/filters";
import { prisma } from "@/lib/db";
import { todayInZurich } from "@/lib/time/zurich";

export const metadata: Metadata = { title: "Réservations" };

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = filtersFromParams(await searchParams);
  const today = todayInZurich();
  const [bookings, pendingSlots, pendingRequests] = await Promise.all([
    listBookings(toBookingFilters(filters, today)),
    prisma.booking.count({ where: { kind: "SLOT", status: "PENDING" } }),
    prisma.booking.count({ where: { kind: "REQUEST", status: "PENDING" } }),
  ]);
  return (
    <BookingsScreen
      initial={bookings}
      initialFilters={filters}
      initialPending={{ SLOT: pendingSlots, REQUEST: pendingRequests }}
      today={today}
    />
  );
}
