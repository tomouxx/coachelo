// Contrôle d'origine des requêtes d'écriture : specs/07 §2.5.
import { getEnv } from "@/lib/env";
import { ForbiddenOrigin } from "@/lib/http/errors";

function originOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function assertSameOrigin(req: Request): void {
  const expected = new URL(getEnv().SITE_URL).origin;
  const origin = req.headers.get("origin");
  const actual = origin ? originOf(origin) : originOf(req.headers.get("referer"));
  if (!actual || actual !== expected) throw new ForbiddenOrigin();
}
