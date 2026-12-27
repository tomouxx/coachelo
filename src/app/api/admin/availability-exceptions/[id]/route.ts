// Suppression d'une exception : specs/05 §5.2.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { handle, json } from "@/lib/http/handler";

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  if (!(await prisma.availabilityException.findUnique({ where: { id }, select: { id: true } }))) {
    throw new NotFound();
  }
  await prisma.availabilityException.delete({ where: { id } });
  return json({ ok: true });
});
