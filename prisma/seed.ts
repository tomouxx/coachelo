import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import { CATALOGUE_2027, catalogSeedSchema, type CatalogSeed } from "./catalogue-2027";

// Script d'initialisation (specs/02 §6). Il ne fait que créer : une table déjà
// remplie n'est jamais modifiée. Usage : npm run seed

export class CatalogSeedInvalid extends Error {
  constructor(path: string, message: string) {
    super(`Catalogue de départ invalide : ${path} ${message}`);
    this.name = "CatalogSeedInvalid";
  }
}

const ADMIN_MESSAGE = "SEED_ADMIN_PASSWORD manquant ou trop court (12 caractères au moins)";
const CREATED = "créé";
const UNCHANGED = "déjà présent, inchangé";

/** Lundi à vendredi 8 h à 19 h, samedi 9 h à 13 h. */
const DEFAULT_RULES = [
  ...[1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMin: 8 * 60, endMin: 19 * 60 })),
  { weekday: 6, startMin: 9 * 60, endMin: 13 * 60 },
];

/** Identifiant posé d'avance, au gabarit d'un cuid, pour relier les formules sans mise à jour. */
function newId(): string {
  return `c${randomBytes(12).toString("hex")}`;
}

function validCatalog(): CatalogSeed {
  const result = catalogSeedSchema.safeParse(CATALOGUE_2027);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new CatalogSeedInvalid(issue.path.join("."), issue.message);
}

const cents = (chf: number | null | undefined) => (chf === null || chf === undefined ? null : chf * 100);

/** Familles, puis offres, puis formules. Les identifiants des formules sont tirés d'abord. */
async function createCatalog(tx: Prisma.TransactionClient, catalog: CatalogSeed): Promise<void> {
  const ids = new Map<string, string>();
  for (const family of catalog) {
    for (const offer of family.offers) for (const f of offer.formulas) ids.set(f.key, newId());
  }
  const ref = (key: string | null) => (key === null ? null : (ids.get(key) ?? null));

  for (const [fi, family] of catalog.entries()) {
    const familyId = newId();
    await tx.offerFamily.create({
      data: {
        id: familyId,
        slug: family.slug,
        kind: family.kind,
        name: family.name,
        tagline: family.tagline,
        accent: family.accent,
        entryFormulaId: ref(family.entry),
        sortOrder: fi,
      },
    });
    for (const [oi, offer] of family.offers.entries()) {
      const offerId = newId();
      await tx.offer.create({
        data: {
          id: offerId,
          familyId,
          slug: offer.slug,
          name: offer.name,
          format: offer.format,
          includes: offer.includes.join("\n"),
          audience: offer.audience ?? "",
          tag: offer.tag ?? "",
          places: offer.places.join(","),
          featuredFormulaId: ref(offer.featured),
          sortOrder: oi,
        },
      });
      for (const [xi, f] of offer.formulas.entries()) {
        await tx.formula.create({
          data: {
            id: ids.get(f.key),
            offerId,
            label: f.label,
            detail: f.detail ?? "",
            launchPriceCents: cents(f.launchChf),
            fullPriceCents: cents(f.fullChf),
            installments: f.installments ?? 1,
            unit: f.unit ?? "",
            priceText: f.priceText ?? "",
            bookingMode: f.bookingMode,
            durationMin: f.durationMin ?? null,
            visible: f.visible ?? true,
            adminNote: f.adminNote ?? "",
            sortOrder: xi,
          },
        });
      }
    }
  }
}

async function main(): Promise<void> {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const catalog = validCatalog();
  // Import après le chargement de .env : le client lit DATABASE_URL.
  const { prisma } = await import("../src/lib/db");
  const { hashPassword, MIN_PASSWORD_LENGTH } = await import("../src/lib/auth/password");
  try {
    let users = UNCHANGED;
    if ((await prisma.user.count()) === 0) {
      const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
      const name = process.env.SEED_ADMIN_NAME?.trim();
      const password = process.env.SEED_ADMIN_PASSWORD ?? "";
      if (!email || !name || password.length < MIN_PASSWORD_LENGTH) throw new Error(ADMIN_MESSAGE);
      await prisma.user.create({ data: { email, name, passwordHash: await hashPassword(password) } });
      users = CREATED;
    }
    console.log(`Comptes : ${users}`);

    let offers = UNCHANGED;
    if ((await prisma.offerFamily.count()) === 0) {
      await prisma.$transaction((tx) => createCatalog(tx, catalog), { timeout: 30_000 });
      offers = CREATED;
    }
    console.log(`Catalogue : ${offers}`);

    let rules = UNCHANGED;
    if ((await prisma.availabilityRule.count()) === 0) {
      await prisma.availabilityRule.createMany({ data: DEFAULT_RULES });
      rules = CREATED;
    }
    console.log(`Disponibilités : ${rules}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
