// Bascule « traité » et suppression d'un message : specs/05 §5.3.
import { requireAdminApi } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { NotFound } from "@/lib/http/errors";
import { handle, json, parseJson } from "@/lib/http/handler";
import { messagePatch, toMessageView } from "../view";

async function assertExists(id: string): Promise<void> {
  if (!(await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } }))) throw new NotFound();
}

export const PATCH = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  const { handled } = await parseJson(req, messagePatch);
  await assertExists(id);
  return json(toMessageView(await prisma.contactMessage.update({ where: { id }, data: { handled } })));
});

export const DELETE = handle(async (req, ctx) => {
  await requireAdminApi(req);
  const { id } = await ctx.params;
  await assertExists(id);
  await prisma.contactMessage.delete({ where: { id } });
  return json({ ok: true });
});
