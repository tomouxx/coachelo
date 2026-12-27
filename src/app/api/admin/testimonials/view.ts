import type { Testimonial } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";

// Témoignages (specs/05 §5.4) : ni note en étoiles ni témoignage d'exemple.

export const NAME_MAX = 190;
export const PROGRAM_MAX = 190;
export const QUOTE_MIN = 5;
export const QUOTE_MAX = 1200;

const fields = {
  name: z.string().trim().min(1, "Indique un nom.").max(NAME_MAX),
  program: z.string().trim().max(PROGRAM_MAX),
  quote: z.string().trim().min(QUOTE_MIN).max(QUOTE_MAX),
};

/** Un témoignage créé n'est pas publié. */
export const testimonialInput = z.strictObject({ ...fields, program: fields.program.default("") });

export const testimonialPatch = z.strictObject({ ...fields, published: z.boolean() }).partial();

export interface TestimonialView {
  id: string;
  name: string;
  program: string;
  quote: string;
  published: boolean;
  sortOrder: number;
}

export function toTestimonialView(t: Testimonial): TestimonialView {
  return { id: t.id, name: t.name, program: t.program, quote: t.quote, published: t.published, sortOrder: t.sortOrder };
}

export async function listTestimonials(): Promise<TestimonialView[]> {
  const rows = await prisma.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  return rows.map(toTestimonialView);
}
