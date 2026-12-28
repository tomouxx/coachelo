// E-mails d'une réservation (specs/04 §6, règle 5) : après l'écriture en base,
// l'un après l'autre. Un échec n'annule rien et ne lève pas.
import type { Booking } from "@prisma/client";
import { bookingKindSchema } from "@/lib/catalog/types";
import { sendMail } from "@/lib/mail";
import { adminRecipients, getMailBrand } from "@/lib/mail/brand";
import { bookingConfirmed, bookingNotifyAdmin, bookingReceived, type BookingMail } from "@/lib/mail/templates";
import { bookingPriceText } from "./price-text";

export function toBookingMail(b: Booking, priceText?: string): BookingMail {
  return {
    kind: bookingKindSchema.catch("REQUEST").parse(b.kind),
    offerName: b.offerName,
    formulaLabel: b.formulaLabel,
    day: b.day,
    startMin: b.startMin,
    durationMin: b.durationMin,
    priceCents: b.priceCents,
    priceText,
    firstName: b.firstName,
    lastName: b.lastName,
    email: b.email,
    phone: b.phone,
    goal: b.goal,
    message: b.message,
  };
}

/** La cliente, puis les administratrices (`replyTo` = e-mail de la cliente). */
export async function sendBookingReceived(b: Booking, priceText?: string): Promise<void> {
  const brand = await getMailBrand();
  const data = toBookingMail(b, priceText);
  await sendMail({ to: b.email, ...bookingReceived(data, brand) });
  const admins = adminRecipients();
  if (admins.length > 0) {
    await sendMail({ to: admins, replyTo: b.email, ...bookingNotifyAdmin(data, brand) });
  }
}

/** À appeler quand `updateBooking` renvoie `becameConfirmed`. Sans montant, le texte de prix vient de la formule. */
export async function sendBookingConfirmed(b: Booking): Promise<void> {
  const data = toBookingMail(b, await bookingPriceText(b));
  await sendMail({ to: b.email, ...bookingConfirmed(data, await getMailBrand()) });
}
