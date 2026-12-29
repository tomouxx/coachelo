// Corps de POST /api/audience (specs/07 §7.1). Hors de route.ts : un fichier
// de route n'exporte que ses méthodes.
import { z } from "zod";

export const audienceInput = z.object({
  kind: z.enum(["view", "booking", "contact"]),
  path: z.string().max(200),
  entry: z.boolean().default(false),
  // Les trois champs suivants décrivent l'arrivée sur le site. Le navigateur
  // les garde en mémoire et les renvoie à chaque passage de la même visite.
  /** Nom d'hôte du référent, jamais son adresse entière. */
  referrer: z.string().max(100).default(""),
  utmSource: z.string().max(100).default(""),
  utmCampaign: z.string().max(100).default(""),
});

export type AudienceInput = z.infer<typeof audienceInput>;
