import { PrismaClient } from "@prisma/client";

// Un seul client par processus. En développement, le rechargement à chaud
// réévalue les modules : le client est rangé sur globalThis pour ne pas
// ouvrir une connexion à chaque rechargement.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
