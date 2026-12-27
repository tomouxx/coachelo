import { NextRequest } from "next/server";

const BASE = process.env.SITE_URL ?? "http://localhost:3000";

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

/** Pose le cookie de session d'un compte de makeAdmin() et l'en-tête Origin = SITE_URL. */
export async function adminRequest(
  method: string,
  path: string,
  body?: unknown,
): Promise<NextRequest> {
  void method;
  void path;
  void body;
  throw new Error("adminRequest : session non encore disponible (T1.3)");
}

export async function readJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
