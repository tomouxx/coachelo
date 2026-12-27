import { z } from "zod";
import type { RichDoc } from "@/lib/richtext/schema";

// Vues du catalogue (specs/03 §2) et valeurs fermées (specs/02 §3).

export const familyKindSchema = z.enum(["FAMILY", "CARTE"]);
export type FamilyKind = z.infer<typeof familyKindSchema>;

export const familyAccentSchema = z.enum(["dark", "sage", "rose"]);
export type FamilyAccent = z.infer<typeof familyAccentSchema>;

/** Ordre d'affichage fixe des lieux. Il n'existe pas de valeur pour le domicile. */
export const PLACES = ["GYM", "OUTDOOR", "ONLINE"] as const;
export const placeSchema = z.enum(PLACES);
export type Place = z.infer<typeof placeSchema>;

export const bookingModeSchema = z.enum(["SLOT", "REQUEST", "NONE"]);
export type BookingMode = z.infer<typeof bookingModeSchema>;

export const bookingKindSchema = z.enum(["SLOT", "REQUEST"]);
export type BookingKind = z.infer<typeof bookingKindSchema>;

export const bookingStatusSchema = z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"]);
export type BookingStatus = z.infer<typeof bookingStatusSchema>;

export const priceTierSchema = z.enum(["LAUNCH", "FULL", "NONE"]);
export type PriceTier = z.infer<typeof priceTierSchema>;

export interface PricingContext {
  today: string; // YYYY-MM-DD, jour courant à Zurich
  launchUntil: string; // réglage pricing.launchUntil
}

export interface FormulaView {
  id: string;
  label: string;
  detail: string;
  launchPriceCents: number | null;
  fullPriceCents: number | null;
  installments: number;
  unit: string;
  priceText: string;
  bookingMode: BookingMode;
  durationMin: number | null;
  sortOrder: number;
  visible: boolean;
  adminNote?: string; // présent seulement en portée "admin"
}

export interface OfferView {
  id: string;
  slug: string;
  name: string;
  format: string;
  includes: string[];
  description: RichDoc | null;
  audience: string;
  tag: string;
  places: Place[];
  imageId: string | null;
  featuredFormula: FormulaView | null;
  formulas: FormulaView[];
  sortOrder: number;
  visible: boolean;
}

export interface FamilyView {
  id: string;
  slug: string;
  kind: FamilyKind;
  name: string;
  tagline: string;
  accent: FamilyAccent;
  imageId: string | null;
  entryFormula: FormulaView | null;
  offers: OfferView[];
  sortOrder: number;
  visible: boolean;
}

export interface Catalog {
  families: FamilyView[];
  pricing: PricingContext;
}

export interface BookableFormula {
  formula: FormulaView;
  offer: { id: string; slug: string; name: string; places: Place[] };
  family: { id: string; slug: string; name: string; kind: FamilyKind };
}
