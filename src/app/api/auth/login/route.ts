// Connexion : specs/07 §2.6.
import { NextResponse } from "next/server";
import { z } from "zod";
import { DUMMY_HASH, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { AccountLocked, InvalidCredentials } from "@/lib/http/errors";
import { handle, parseJson } from "@/lib/http/handler";
import { assertSameOrigin } from "@/lib/security/origin";
import { clientIp, hit, isLimited, key, rateLimit, resetLimit } from "@/lib/security/rate-limit";

const WINDOW_SECONDS = 900;

const loginInput = z.object({
  email: z.string().trim().toLowerCase().email().max(190),
  password: z.string().min(1).max(200),
});

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  await rateLimit(key("login-ip", ip), 20, WINDOW_SECONDS);
  const { email, password } = await parseJson(req, loginInput);

  const k = key("login", email, ip);
  if (await isLimited(k, 5, WINDOW_SECONDS)) throw new AccountLocked();

  const user = await prisma.user.findUnique({ where: { email } });
  let valid = false;
  if (user) valid = await verifyPassword(password, user.passwordHash);
  else await verifyPassword(password, DUMMY_HASH);
  if (!user || !valid) {
    await hit(k, WINDOW_SECONDS);
    throw new InvalidCredentials();
  }

  await resetLimit(k);
  const res = NextResponse.json({ ok: true, name: user.name });
  await createSession(res, user);
  return res;
});
