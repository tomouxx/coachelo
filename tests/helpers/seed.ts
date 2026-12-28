import type { AvailabilityRule, Formula, Offer, OfferFamily, User } from "@prisma/client";
import { spawnSync } from "node:child_process";
import bcrypt from "bcryptjs";
import { prisma } from "./db";

export const TEST_PASSWORD = "motdepasse-de-test";

export async function makeAdmin(
  over: Partial<{ email: string; password: string; name: string }> = {},
): Promise<User> {
  return prisma.user.create({
    data: {
      email: over.email ?? "admin@test.ch",
      name: over.name ?? "Admin Test",
      passwordHash: await bcrypt.hash(over.password ?? TEST_PASSWORD, 4),
    },
  });
}

/**
 * Une famille, une offre, une formule SLOT de 60 min à 12000 / 15000 centimes
 * et une formule REQUEST à 120000 / 120000 centimes.
 */
export async function makeCatalog(): Promise<{
  family: OfferFamily;
  offer: Offer;
  slot: Formula;
  request: Formula;
}> {
  const family = await prisma.offerFamily.create({
    data: { slug: "sport", name: "Sport", tagline: "Bouger mieux." },
  });
  const offer = await prisma.offer.create({
    data: {
      familyId: family.id,
      slug: "coaching-en-salle",
      name: "Coaching en salle",
      format: "Séance individuelle",
      includes: "Échauffement\nSéance guidée",
      places: "GYM",
    },
  });
  const slot = await prisma.formula.create({
    data: {
      offerId: offer.id,
      label: "Séance découverte",
      launchPriceCents: 12000,
      fullPriceCents: 15000,
      bookingMode: "SLOT",
      durationMin: 60,
      unit: "la séance",
      sortOrder: 0,
    },
  });
  const request = await prisma.formula.create({
    data: {
      offerId: offer.id,
      label: "Pack de 10 séances",
      launchPriceCents: 120000,
      fullPriceCents: 120000,
      bookingMode: "REQUEST",
      sortOrder: 1,
    },
  });
  return { family, offer, slot, request };
}

export async function makeRule(
  weekday: number,
  startMin: number,
  endMin: number,
): Promise<AvailabilityRule> {
  return prisma.availabilityRule.create({ data: { weekday, startMin, endMin } });
}

export interface SeedRun {
  code: number | null;
  stdout: string;
  stderr: string;
}

/** Lance `prisma/seed.ts` dans un processus fils, sur la base de test. */
export function runSeedScript(env: Record<string, string> = {}): SeedRun {
  const result = spawnSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

export const SEED_ADMIN = {
  SEED_ADMIN_EMAIL: "Elodie@Exemple.ch",
  SEED_ADMIN_NAME: "Élodie",
  SEED_ADMIN_PASSWORD: "motdepasse-long",
};
