// Mesure d'audience, écriture et lecture des compteurs (specs/07 §7.1).
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { AudienceRow, Device, HitKind } from "./model";

export interface Hit {
  day: string;
  path: string;
  source: string;
  campaign: string;
  device: Device;
  kind: HitKind;
  /** Première page d'une visite : compte une visite en plus de la page vue. */
  entry: boolean;
}

function increments(hit: Hit): { views: number; visits: number; bookings: number; contacts: number } {
  return {
    views: hit.kind === "view" ? 1 : 0,
    visits: hit.kind === "view" && hit.entry ? 1 : 0,
    bookings: hit.kind === "booking" ? 1 : 0,
    contacts: hit.kind === "contact" ? 1 : 0,
  };
}

function isDuplicate(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

/** Ajoute un passage aux compteurs du jour. Deux passages simultanés ne se perdent pas. */
export async function recordHit(hit: Hit): Promise<void> {
  const { day, path, source, campaign, device } = hit;
  const where = { day, path, source, campaign, device };
  const inc = increments(hit);
  const data = {
    views: { increment: inc.views },
    visits: { increment: inc.visits },
    bookings: { increment: inc.bookings },
    contacts: { increment: inc.contacts },
  };
  const { count } = await prisma.audienceDay.updateMany({ where, data });
  if (count > 0) return;
  try {
    await prisma.audienceDay.create({ data: { ...where, ...inc } });
  } catch (err) {
    // Une autre requête vient de créer la ligne : on l'incrémente.
    if (!isDuplicate(err)) throw err;
    await prisma.audienceDay.updateMany({ where, data });
  }
}

/** Compteurs des jours `from` à `to` compris (YYYY-MM-DD). */
export function loadAudience(from: string, to: string): Promise<AudienceRow[]> {
  return prisma.audienceDay.findMany({
    where: { day: { gte: from, lte: to } },
    select: {
      day: true, path: true, source: true, campaign: true, device: true,
      views: true, visits: true, bookings: true, contacts: true,
    },
  });
}

/** Premier jour mesuré, ou `null` tant que rien n'a été compté. */
export async function firstMeasuredDay(): Promise<string | null> {
  const row = await prisma.audienceDay.findFirst({ orderBy: { day: "asc" }, select: { day: true } });
  return row?.day ?? null;
}
