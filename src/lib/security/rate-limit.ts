// Limite de fréquence à fenêtre fixe, en base : specs/07 §4.1.
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { RateLimited } from "@/lib/http/errors";

const DAY_MS = 24 * 60 * 60 * 1000;

export function key(prefix: string, ...parts: string[]): string {
  const digest = createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 32);
  return `${prefix}:${digest}`;
}

function windowStartOf(now: Date, windowSeconds: number): Date {
  const size = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / size) * size);
}

function hasCode(err: unknown, code: string): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;
}

// updateMany plutôt qu'update : une ligne absente est le cas courant d'une
// nouvelle fenêtre, et update la signalerait par une erreur journalisée.
async function increment(k: string, windowStart: Date): Promise<number | null> {
  const where = { key: k, windowStart };
  const { count } = await prisma.rateLimit.updateMany({ where, data: { count: { increment: 1 } } });
  if (count === 0) return null;
  const row = await prisma.rateLimit.findUnique({ where: { key_windowStart: where } });
  return row?.count ?? null;
}

export async function hit(k: string, windowSeconds: number, now: Date = new Date()): Promise<number> {
  const windowStart = windowStartOf(now, windowSeconds);
  const updated = await increment(k, windowStart);
  if (updated !== null) return updated;
  try {
    await prisma.rateLimit.create({ data: { key: k, windowStart, count: 1 } });
  } catch (err) {
    if (!hasCode(err, "P2002")) throw err;
    const retried = await increment(k, windowStart);
    if (retried === null) throw err;
    return retried;
  }
  await prisma.rateLimit.deleteMany({
    where: { windowStart: { lt: new Date(now.getTime() - DAY_MS) } },
  });
  return 1;
}

export async function isLimited(
  k: string,
  max: number,
  windowSeconds: number,
  now: Date = new Date(),
): Promise<boolean> {
  const row = await prisma.rateLimit.findUnique({
    where: { key_windowStart: { key: k, windowStart: windowStartOf(now, windowSeconds) } },
  });
  return (row?.count ?? 0) >= max;
}

export async function rateLimit(
  k: string,
  max: number,
  windowSeconds: number,
  now: Date = new Date(),
): Promise<void> {
  const count = await hit(k, windowSeconds, now);
  if (count > max) {
    const end = windowStartOf(now, windowSeconds).getTime() + windowSeconds * 1000;
    throw new RateLimited((end - now.getTime()) / 1000);
  }
}

export async function resetLimit(k: string): Promise<void> {
  await prisma.rateLimit.deleteMany({ where: { key: k } });
}

/**
 * Adresse de la visiteuse, lue dans `x-forwarded-for`.
 *
 * Un mandataire ajoute l'adresse qu'il voit à la fin de l'en-tête, après ce
 * que le client a pu y écrire lui-même. Avec `TRUSTED_PROXY_HOPS` (nombre de
 * mandataires de l'hébergeur), on lit donc l'adresse en partant de la fin :
 * une valeur falsifiée par le client n'est jamais retenue. Sans ce réglage, on
 * garde la première adresse (comportement d'origine, contournable).
 */
export function clientIpFrom(header: string | null, trustedHops: number | undefined): string {
  const parts = (header ?? "").split(",").map((p) => p.replace(/\s+/g, "")).filter(Boolean);
  if (parts.length === 0) return "unknown";
  const picked = trustedHops === undefined ? parts[0] : parts[Math.max(0, parts.length - trustedHops)];
  return picked.slice(0, 45);
}

export function clientIp(req: Request): string {
  return clientIpFrom(req.headers.get("x-forwarded-for"), getEnv().TRUSTED_PROXY_HOPS);
}
