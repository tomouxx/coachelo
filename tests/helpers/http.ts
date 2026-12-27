import type { User } from "@prisma/client";
import { NextRequest } from "next/server";
import { SESSION_COOKIE, signSession } from "@/lib/auth/session";
import { prisma } from "./db";
import { makeAdmin } from "./seed";

const BASE = process.env.SITE_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = "admin@test.ch";

export function jsonRequest(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): NextRequest {
  const init: { method: string; headers: Record<string, string>; body?: string } = {
    method,
    headers: { ...headers },
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers["content-type"] ??= "application/json";
  }
  return new NextRequest(new URL(path, BASE), init);
}

/** Requête d'une visiteuse (specs/07 §8) : `jsonRequest` avec Origin = SITE_URL. */
export function publicRequest(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): NextRequest {
  return jsonRequest(method, path, body, { origin: BASE, ...headers });
}

/** Cookie de session d'un compte, sous la forme d'un en-tête Cookie. */
export async function sessionCookie(user: User): Promise<string> {
  return `${SESSION_COOKIE}=${await signSession(user)}`;
}

/**
 * Pose le cookie de session d'un compte de makeAdmin() (créé au premier appel
 * après resetDb) et l'en-tête Origin = SITE_URL. `headers` les remplace au besoin.
 */
export async function adminRequest(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<NextRequest> {
  const user =
    (await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } })) ??
    (await makeAdmin({ email: ADMIN_EMAIL }));
  return jsonRequest(method, path, body, {
    origin: BASE,
    cookie: await sessionCookie(user),
    ...headers,
  });
}

export function ctx(params: Record<string, string> = {}): {
  params: Promise<Record<string, string>>;
} {
  return { params: Promise.resolve(params) };
}

export async function readJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
