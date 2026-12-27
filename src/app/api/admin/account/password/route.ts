// Changement de mot de passe : specs/07 §2.7.
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, isAcceptablePassword, verifyPassword } from "@/lib/auth/password";
import { createSession, requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { ValidationFailed, WeakPassword } from "@/lib/http/errors";
import { handle, parseJson } from "@/lib/http/handler";
import { key, rateLimit } from "@/lib/security/rate-limit";

const passwordInput = z.object({
  currentPassword: z.string().max(200),
  newPassword: z.string(),
});

export const POST = handle(async (req) => {
  const session = await requireAdminApi(req);
  await rateLimit(key("password", session.userId), 5, 900);
  const { currentPassword, newPassword } = await parseJson(req, passwordInput);

  if (!isAcceptablePassword(newPassword)) {
    throw new WeakPassword({ newPassword: "Le mot de passe doit compter 12 caractères au moins." });
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId } });
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ValidationFailed({ currentPassword: "Mot de passe actuel incorrect." });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  const res = NextResponse.json({ ok: true });
  await createSession(res, updated);
  return res;
});
