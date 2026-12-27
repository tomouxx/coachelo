// Contrats des routes publiques de réservation (specs/04 §3). Importé par les
// routes et par le parcours client : aucun accès à la base ici.
import { z } from "zod";
import type { BookingKind } from "@/lib/catalog/types";
import { isDay } from "@/lib/time/zurich";

export const availabilityQuery = z.strictObject({
  day: z.string().refine(isDay),
  formule: z.string().min(1).max(40),
});

export interface AvailabilityResponse {
  slots: { startMin: number; label: string }[]; // label = formatMinutes(startMin)
}

const person = {
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(190),
  phone: z.string().trim().min(6).max(30),
  goal: z.string().trim().max(500).optional(),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true),
  website: z.string().max(200).optional(), // champ leurre, vide chez une humaine
};

export const bookingInput = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("SLOT"),
    formulaId: z.string().min(1).max(40),
    day: z.string().refine(isDay),
    startMin: z.number().int().min(0).max(1425).multipleOf(15),
    ...person,
  }),
  z.strictObject({
    kind: z.literal("REQUEST"),
    formulaId: z.string().min(1).max(40),
    ...person,
  }),
]);

export type BookingInput = z.infer<typeof bookingInput>;

export interface BookingSummary {
  offerName: string;
  formulaLabel: string;
  day: string | null;
  startMin: number | null;
  durationMin: number | null;
  priceText: string; // currentPrice(...).text, unité comprise
}

export interface BookingResponse {
  id: string;
  kind: BookingKind;
  status: "PENDING";
  summary: BookingSummary;
}
