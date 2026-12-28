// Liste des réservations : specs/05 §5.1.
import { requireAdminApi } from "@/lib/auth/session";
import { handle, json } from "@/lib/http/handler";
import { bookingsQuery, filtersFromQuery, listBookings } from "./view";

export const GET = handle(async (req) => {
  await requireAdminApi(req);
  const query = bookingsQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json(await listBookings(filtersFromQuery(query)));
});
