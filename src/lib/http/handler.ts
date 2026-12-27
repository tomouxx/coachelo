// Gestionnaire commun des routes : specs/07 §5.
import type { NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { ApiError, Internal, NotFound, ValidationFailed } from "./errors";

z.config(z.locales.fr());

export const MAX_JSON_BYTES = 100_000;

export type Ctx = { params: Promise<Record<string, string>> };
export type Handler = (req: NextRequest, ctx: Ctx) => Promise<Response>;

export function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

/** Premier message de chaque chemin, segments joints par un point. */
export function zodFields(err: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const path = issue.path.map(String).join(".");
    if (!(path in fields)) fields[path] = issue.message;
  }
  return fields;
}

function isPrismaNotFound(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: unknown }).code === "P2025" &&
    typeof (err as { clientVersion?: unknown }).clientVersion === "string"
  );
}

function errorResponse(err: ApiError): Response {
  return json(
    { error: err.message, code: err.code, ...(err.fields ? { fields: err.fields } : {}) },
    err.status,
    err.headers,
  );
}

export function handle(fn: Handler): Handler {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return errorResponse(err);
      if (err instanceof ZodError) return errorResponse(new ValidationFailed(zodFields(err)));
      if (isPrismaNotFound(err)) return errorResponse(new NotFound());
      const name = err instanceof Error ? err.name : typeof err;
      console.error("[api]", req.method, new URL(req.url).pathname, name);
      return errorResponse(new Internal());
    }
  };
}

export async function parseJson<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    throw new ValidationFailed(undefined, "Format de requête inattendu.");
  }
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > MAX_JSON_BYTES) {
    throw new ValidationFailed(undefined, "Requête trop volumineuse.");
  }
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) {
    throw new ValidationFailed(undefined, "Requête trop volumineuse.");
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ValidationFailed(undefined, "Requête illisible.");
  }
  return schema.parse(data);
}
