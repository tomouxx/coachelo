// Comptes du back-office : specs/07 §2.7.
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { hashPassword, isAcceptablePassword } from "@/lib/auth/password";
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { ValidationFailed, WeakPassword } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";

const PUBLIC_FIELDS = { id: true, email: true, name: true, createdAt: true } as const;
const EMAIL_TAKEN = { email: "Cette adresse est déjà utilisée par un compte." };

const userInput = z.object({
  email: z.string().trim().toLowerCase().email().max(190),
  name: z.string().trim().min(1).max(120),
  password: z.string(),
});

export const GET = handle(async (req) => {
  await requireAdminApi(req);
  const users = await prisma.user.findMany({ select: PUBLIC_FIELDS, orderBy: { createdAt: "asc" } });
  return json(users);
});

export const POST = handle(async (req) => {
  await requireAdminApi(req);
  const { email, name, password } = await parseJson(req, userInput);
  if (!isAcceptablePassword(password)) {
    throw new WeakPassword({ password: "Le mot de passe doit compter 12 caractères au moins." });
  }
  if (await prisma.user.findUnique({ where: { email } })) throw new ValidationFailed(EMAIL_TAKEN);

  try {
    const user = await prisma.user.create({
      data: { email, name, passwordHash: await hashPassword(password) },
      select: PUBLIC_FIELDS,
    });
    return json(user, 201);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new ValidationFailed(EMAIL_TAKEN);
    }
    throw err;
  }
});
