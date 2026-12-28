// Sonde de disponibilité pour l'hébergement : specs/09 T8.6.
// Répond { ok: true } après un aller-retour vers la base, rien d'autre.
import { prisma } from "@/lib/db";
import { handle, json } from "@/lib/http/handler";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await prisma.$queryRaw`SELECT 1`;
  return json({ ok: true }, 200, { "Cache-Control": "no-store" });
});
