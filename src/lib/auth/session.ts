// Session signée du back-office : specs/07 §2.
import { createHash } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { Unauthorized } from "@/lib/http/errors";
import { assertSameOrigin } from "@/lib/security/origin";

export const SESSION_COOKIE = "coachelo_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export interface Session {
  userId: string;
  email: string;
  name: string;
}
type SessionUser = { id: string; email: string; name: string; passwordHash: string };
type Verified = Session & { ph: string };

function secretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().SESSION_SECRET);
}

function passwordFingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
}

export async function signSession(user: SessionUser, now: Date = new Date()): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT({ email: user.email, name: user.name, ph: passwordFingerprint(user.passwordHash) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_TTL_SECONDS)
    .sign(secretKey());
}

async function verifyToken(token: string | undefined, now: Date = new Date()): Promise<Verified | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
      currentDate: now,
    });
    const { sub, email, name, ph } = payload;
    if (typeof sub !== "string" || typeof email !== "string" || typeof name !== "string") return null;
    if (typeof ph !== "string") return null;
    return { userId: sub, email, name, ph };
  } catch {
    return null;
  }
}

export async function verifySession(token: string | undefined, now?: Date): Promise<Session | null> {
  const verified = await verifyToken(token, now);
  if (!verified) return null;
  const { userId, email, name } = verified;
  return { userId, email, name };
}

/** Étapes 3 à 5 de specs/07 §2.4 : jeton valide, compte présent, mot de passe inchangé. */
async function sessionFromToken(token: string | undefined): Promise<Session | null> {
  const verified = await verifyToken(token);
  if (!verified) return null;
  const user = await prisma.user.findUnique({ where: { id: verified.userId } });
  if (!user || passwordFingerprint(user.passwordHash) !== verified.ph) return null;
  return { userId: user.id, email: user.email, name: user.name };
}

export async function createSession(res: NextResponse, user: SessionUser): Promise<void> {
  res.cookies.set(SESSION_COOKIE, await signSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function destroySession(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function readSession(): Promise<Session | null> {
  const store = await cookies();
  return sessionFromToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireAdminPage(): Promise<Session> {
  const session = await readSession();
  if (!session) redirect("/admin/login");
  return session;
}

export async function requireAdminApi(req: NextRequest): Promise<Session> {
  if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
  const session = await sessionFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) throw new Unauthorized();
  return session;
}
