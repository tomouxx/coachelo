// Suppression d'un compte : specs/07 §2.7.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { LastAccount } from "@/lib/http/errors";
import { handle, json } from "@/lib/http/handler";

export const DELETE = handle(async (req, ctx) => {
  const session = await requireAdminApi(req);
  const { id } = await ctx.params;
  if (id === session.userId || (await prisma.user.count()) <= 1) throw new LastAccount();
  await prisma.user.delete({ where: { id } });
  return json({ ok: true });
});
