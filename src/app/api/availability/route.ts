// Créneaux libres d'un jour pour une formule : specs/04 §3.1.
import { availabilityQuery, type AvailabilityResponse } from "@/lib/booking/schema";
import { getAvailableSlots } from "@/lib/booking/slots";
import { getFormulaForBooking } from "@/lib/catalog/queries";
import { FormulaNotBookable, FormulaNotFound } from "@/lib/http/errors";
import { handle, json } from "@/lib/http/handler";
import { clientIp, key, rateLimit } from "@/lib/security/rate-limit";

export const GET = handle(async (req) => {
  await rateLimit(key("availability", clientIp(req)), 300, 3600);
  const query = availabilityQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
  const b = await getFormulaForBooking(query.formule);
  if (!b) throw new FormulaNotFound();
  const { bookingMode, durationMin } = b.formula;
  if (bookingMode !== "SLOT" || !durationMin) throw new FormulaNotBookable();
  const body: AvailabilityResponse = { slots: await getAvailableSlots(query.day, durationMin) };
  return json(body, 200, { "Cache-Control": "no-store" });
});
