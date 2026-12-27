// Corps de POST /api/contact (specs/07 §3.2). Hors de route.ts : un fichier de
// route n'exporte que ses méthodes.
import { z } from "zod";

export const contactInput = z.object({
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().max(80).default(""),
  email: z.string().trim().toLowerCase().email().max(190),
  phone: z.string().trim().max(30).default(""),
  topic: z.string().trim().max(80).default(""),
  message: z.string().trim().min(5).max(3000),
  consent: z.literal(true),
  website: z.string().max(200).default(""), // champ leurre (specs/07 §4.3)
});

export type ContactInput = z.infer<typeof contactInput>;
