// Déconnexion : specs/07 §2.7.
import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth/session";
import { handle } from "@/lib/http/handler";
import { assertSameOrigin } from "@/lib/security/origin";

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const res = NextResponse.json({ ok: true });
  destroySession(res);
  return res;
});
