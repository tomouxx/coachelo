// Réservation sur créneau ou demande : specs/04 §3.2.
import { createBookingWithPrice } from "@/lib/booking/create";
import { sendBookingReceived } from "@/lib/booking/notify";
import { bookingInput, type BookingResponse } from "@/lib/booking/schema";
import { bookingKindSchema } from "@/lib/catalog/types";
import { handle, json, parseJson } from "@/lib/http/handler";
import { clientIp, key, rateLimit } from "@/lib/security/rate-limit";

export const POST = handle(async (req) => {
  await rateLimit(key("booking", clientIp(req)), 5, 3600);
  const input = await parseJson(req, bookingInput);

  if (input.website) {
    const decoy: BookingResponse = {
      id: "",
      kind: input.kind,
      status: "PENDING",
      summary: { offerName: "", formulaLabel: "", day: null, startMin: null, durationMin: null, priceText: "" },
    };
    return json(decoy, 201);
  }

  const { booking, price } = await createBookingWithPrice(input, { now: new Date() });
  await sendBookingReceived(booking, price.text);

  const body: BookingResponse = {
    id: booking.id,
    kind: bookingKindSchema.parse(booking.kind),
    status: "PENDING",
    summary: {
      offerName: booking.offerName,
      formulaLabel: booking.formulaLabel,
      day: booking.day,
      startMin: booking.startMin,
      durationMin: booking.durationMin,
      priceText: [price.text, price.unit].filter(Boolean).join(" "),
    },
  };
  return json(body, 201);
});
